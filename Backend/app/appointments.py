from datetime import date
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .database import get_db
from .models import Appointment, Patient, Doctor, User
from .schemas import AppointmentInput, AppointmentStatusInput
from .security import current_user


router = APIRouter(
    prefix="/api/appointments",
    tags=["Appointments"]
)

ACTIVE = {"Pending", "Confirmed"}


# ==========================================
# Filter appointments according to user role
# ==========================================

def scoped_query(user):

    q = select(Appointment)

    if user.role == "doctor":
        q = q.where(
            Appointment.doctor_id == user.ref_id
        )

    elif user.role == "patient":
        q = q.where(
            Appointment.patient_id == user.ref_id
        )

    return q


def appointment_rows(db, user):

    return db.scalars(
        scoped_query(user).order_by(
            Appointment.date.desc(),
            Appointment.time.desc(),
            Appointment.id
        )
    ).all()


def appointment_json(db, a):

    p = db.get(Patient, a.patient_id)

    return {
        "id": a.id,
        "patientId": a.patient_id,
        "doctorId": a.doctor_id,

        "patientName": (
            f"{p.first_name} {p.last_name}"
            if p else "Unknown"
        ),

        "specialty": a.specialty,
        "date": a.date.isoformat(),
        "time": a.time,
        "reason": a.reason,
        "status": a.status
    }


def appointment_list(db, user):

    return [
        appointment_json(db, a)
        for a in appointment_rows(db, user)
    ]


def get_appointment(db, user, aid, lock=False):

    q = scoped_query(user).where(
        Appointment.id == aid
    )

    a = db.scalar(
        q.with_for_update() if lock else q
    )

    if not a:
        raise HTTPException(
            404,
            "Appointment not found in this workspace."
        )

    return a


# ==========================================
# Validate and save appointment
# ==========================================

def commit_booking(db):

    try:
        db.commit()

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            409,
            "The doctor or patient already has a booking "
            "at this time. Choose another slot."
        )


def validate_booking(db, user, b, existing=None):

    p = db.get(Patient, b.patientId)
    d = db.get(Doctor, b.doctorId)

    if not p or not d:
        raise HTTPException(
            404,
            "Patient or doctor not found."
        )

    if (
        user.role == "patient"
        and p.id != user.ref_id
    ):
        raise HTTPException(
            403,
            "You can only book your own appointment."
        )

    if user.role == "doctor":

        if d.id != user.ref_id:
            raise HTTPException(
                403,
                "You can only manage your own appointments."
            )

        if (
            existing is None
            and p.doctor_id != user.ref_id
        ):
            raise HTTPException(
                403,
                "Choose a patient assigned to your workspace."
            )

    if existing and (
        existing.patient_id != p.id
        or existing.doctor_id != d.id
    ):
        raise HTTPException(
            409,
            "Cancel and create a new booking "
            "to change the patient or doctor."
        )

    if (
        not db.get(User, p.user_id).active
        or not db.get(User, d.user_id).active
    ):
        raise HTTPException(
            422,
            "Choose an active patient and doctor."
        )

    if b.specialty != d.specialty:
        raise HTTPException(
            422,
            "Select the doctor's specialty."
        )

    if b.date < date.today():
        raise HTTPException(
            422,
            "Choose today or a future date."
        )

    return p, d


def set_slots(a):

    if a.status in ACTIVE:

        slot = f"{a.date.isoformat()}T{a.time}"

        a.doctor_slot = f"{a.doctor_id}|{slot}"

        a.patient_slot = f"{a.patient_id}|{slot}"

    else:

        a.doctor_slot = None
        a.patient_slot = None


def apply_fields(a, b, status):

    a.patient_id = b.patientId
    a.doctor_id = b.doctorId
    a.specialty = b.specialty
    a.date = b.date
    a.time = b.time
    a.reason = b.reason
    a.status = status

    set_slots(a)


# ==========================================
# GET - List appointments
# ==========================================

@router.get("")
def list_appointments(
    u: User = Depends(current_user),
    db: Session = Depends(get_db)
):

    return appointment_list(db, u)


# ==========================================
# POST - Create appointment
# ==========================================

@router.post("", status_code=201)
def create_appointment(
    body: AppointmentInput,
    u: User = Depends(current_user),
    db: Session = Depends(get_db)
):

    validate_booking(db, u, body)

    a = Appointment(
        id="APT-" + uuid4().hex[:24].upper()
    )

    status = (
        "Pending"
        if u.role == "patient"
        else "Confirmed"
    )

    apply_fields(a, body, status)

    db.add(a)

    commit_booking(db)

    return appointment_json(db, a)


# ==========================================
# PUT - Reschedule appointment
# ==========================================

@router.put("/{aid}")
def reschedule_appointment(
    aid: str,
    body: AppointmentInput,
    u: User = Depends(current_user),
    db: Session = Depends(get_db)
):

    a = get_appointment(
        db, u, aid, lock=True
    )

    if a.status not in ACTIVE:
        raise HTTPException(
            409,
            "This appointment cannot be rescheduled."
        )

    validate_booking(db, u, body, a)

    status = (
        "Pending"
        if u.role == "patient"
        else a.status
    )

    apply_fields(a, body, status)

    commit_booking(db)

    return appointment_json(db, a)


# ==========================================
# PATCH - Change appointment status
# ==========================================

@router.patch("/{aid}/status")
def change_status(
    aid: str,
    body: AppointmentStatusInput,
    u: User = Depends(current_user),
    db: Session = Depends(get_db)
):

    a = get_appointment(
        db, u, aid, lock=True
    )

    if (
        u.role == "patient"
        and body.status != "Cancelled"
    ):
        raise HTTPException(
            403,
            "Patients may cancel their own appointment, "
            "not approve or complete it."
        )

    allowed = {
        "Pending": {
            "Confirmed",
            "Cancelled"
        },
        "Confirmed": {
            "Completed",
            "Cancelled"
        }
    }

    if body.status not in allowed.get(a.status, set()):
        raise HTTPException(
            409,
            "This status transition is not allowed."
        )

    if (
        body.status == "Confirmed"
        and a.date < date.today()
    ):
        raise HTTPException(
            409,
            "Reschedule this past appointment before confirming it."
        )

    a.status = body.status

    set_slots(a)

    commit_booking(db)

    return appointment_json(db, a)