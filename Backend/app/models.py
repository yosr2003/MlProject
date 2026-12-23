"""Five persistent tables; specialty and medical details stay simple."""
from datetime import datetime
from sqlalchemy import String, Boolean, Date, DateTime, Double, ForeignKey, JSON, Text, Index
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base

class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(48), primary_key=True)
    name: Mapped[str] = mapped_column(String(160))
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(220))
    role: Mapped[str] = mapped_column(String(12))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    ref_id: Mapped[str] = mapped_column(String(48), unique=True)
    registered: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
class Doctor(Base):
    __tablename__ = "doctors"
    id: Mapped[str] = mapped_column(String(48), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), unique=True)
    first_name: Mapped[str] = mapped_column(String(80))
    last_name: Mapped[str] = mapped_column(String(80))
    specialty: Mapped[str] = mapped_column(String(100))
    phone: Mapped[str] = mapped_column(String(50), default="")
    professional_id: Mapped[str] = mapped_column(String(100), unique=True)
class Patient(Base):
    __tablename__ = "patients"
    id: Mapped[str] = mapped_column(String(48), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), unique=True)
    doctor_id: Mapped[str] = mapped_column(ForeignKey("doctors.id"), index=True)
    first_name: Mapped[str] = mapped_column(String(80))
    last_name: Mapped[str] = mapped_column(String(80))
    dob: Mapped[object] = mapped_column(Date)
    sex: Mapped[str] = mapped_column(String(10))
    phone: Mapped[str] = mapped_column(String(50), default="")
    details: Mapped[dict] = mapped_column(JSON, default=dict)
class Prediction(Base):
    __tablename__ = "predictions"
    id: Mapped[str] = mapped_column(String(48), primary_key=True)
    patient_id: Mapped[str] = mapped_column(ForeignKey("patients.id"), index=True)
    doctor_id: Mapped[str] = mapped_column(ForeignKey("doctors.id"), index=True)
    dataset: Mapped[str] = mapped_column(String(12), index=True)
    schema_id: Mapped[str] = mapped_column(String(32))
    model_version: Mapped[str] = mapped_column(String(160))
    inputs: Mapped[dict] = mapped_column(JSON)
    output: Mapped[dict] = mapped_column(JSON)
    predicted_class: Mapped[str] = mapped_column(String(32))
    score: Mapped[float] = mapped_column(Double)
    threshold: Mapped[float] = mapped_column(Double)
    status: Mapped[str] = mapped_column(String(20), default="Draft")
    notes: Mapped[str] = mapped_column(Text, default="")
    conclusion: Mapped[str] = mapped_column(Text, default="")
    recommendations: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)
    published_at: Mapped[datetime|None] = mapped_column(DateTime, nullable=True)
class LoginSession(Base):
    __tablename__ = "login_sessions"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime, index=True)
class Appointment(Base):
    __tablename__ = "appointments"

    id: Mapped[str] = mapped_column(
        String(48), primary_key=True
    )

    patient_id: Mapped[str] = mapped_column(
        ForeignKey("patients.id"), index=True
    )

    doctor_id: Mapped[str] = mapped_column(
        ForeignKey("doctors.id"), index=True
    )

    specialty: Mapped[str] = mapped_column(String(100))

    date: Mapped[object] = mapped_column(Date, index=True)

    time: Mapped[str] = mapped_column(String(5))

    reason: Mapped[str] = mapped_column(Text)

    status: Mapped[str] = mapped_column(
        String(20), default="Pending", index=True
    )

    doctor_slot: Mapped[str | None] = mapped_column(
        String(80), unique=True, nullable=True
    )

    patient_slot: Mapped[str | None] = mapped_column(
        String(80), unique=True, nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow
    )
