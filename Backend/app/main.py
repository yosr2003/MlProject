from contextlib import asynccontextmanager
from datetime import date, datetime
from uuid import uuid4
import json, os
from fastapi import FastAPI, Depends, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from sqlalchemy import select, func, delete
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from .database import Base, engine, SessionLocal, get_db, ROOT
from .models import User, Doctor, Patient, Prediction, LoginSession
from .schemas import Login, DoctorInput, PatientInput, PredictInput, ReviewInput
from .security import hash_password, verify_password, issue_session, current_user, require, revoke_session, COOKIE
from .ml import SCHEMAS, VERSION, infer, bundle_for
from .appointments import (
    router as appointments_router,
    appointment_list,
    appointment_rows
)

DEMO_PASSWORD=os.getenv("DEMO_PASSWORD","Demo123!")
DETAIL_KEYS=["address","city","country","postalCode","emergencyName","emergencyPhone","bloodGroup","medicalHistory","conditions","allergies","medications","familyHistory","observations","smoking"]
PRIVATE_KEYS={"emergencyName","emergencyPhone","bloodGroup","medicalHistory","conditions","allergies","medications","familyHistory","observations","smoking"}
def uid(prefix):return prefix+"-"+uuid4().hex[:24].upper()
def user_json(u):return dict(id=u.id,name=u.name,email=u.email,role=u.role,active=u.active,refId=u.ref_id,registered=u.registered.date().isoformat())
def doctor_json(d,u):return dict(id=d.id,firstName=d.first_name,lastName=d.last_name,specialty=d.specialty,email=u.email,phone=d.phone,professionalId=d.professional_id,active=u.active)
def patient_json(p,u,role):
    detail={k:(p.details or {}).get(k,"Unknown" if k in ("smoking","bloodGroup") else "") for k in DETAIL_KEYS}
    if role=="admin":
        for k in PRIVATE_KEYS:detail[k]="Unknown" if k in ("smoking","bloodGroup") else ""
    return dict(id=p.id,firstName=p.first_name,lastName=p.last_name,dob=p.dob.isoformat(),sex=p.sex,email=u.email,phone=p.phone,doctorId=p.doctor_id,registered=u.registered.date().isoformat(),active=u.active,**detail)
def prediction_json(p,role):
    data=dict(id=p.id,patientId=p.patient_id,doctorId=p.doctor_id,schemaId=p.schema_id,date=p.created_at.date().isoformat(),dataset=p.dataset,
      model="Guarded "+p.output.get("baseModel","XGBoost")+"–ANN · "+p.model_version,score=p.score,threshold=p.threshold,predictedClass=p.predicted_class,
      status=p.status,values=p.inputs,notes=p.notes,conclusion=p.conclusion,recommendations=p.recommendations,**{k:v for k,v in p.output.items() if k in ["classScores","contributions","xgboostScore","annScore","annWeight","baseModel","researchOnly","actualInference","artifact","modelVersion"]})
    if role=="patient":data["notes"]=""
    if role=="admin":
        data.update(values={},notes="",conclusion="",recommendations="",contributions=[],classScores=[])
    return data
def commit(db):
    try:db.commit()
    except IntegrityError:db.rollback();raise HTTPException(409,"Email or professional registration already exists.")
def check_email(db,email,except_id=None):
    if db.scalar(select(User).where(User.email==email,User.id!=except_id)) is not None:raise HTTPException(409,"Email already exists.")
def doctor_rows(db):
    return db.execute(select(Doctor,User).join(User,Doctor.user_id==User.id).order_by(Doctor.first_name,Doctor.last_name)).all()
def patient_rows(db,user):
    q=select(Patient,User).join(User,Patient.user_id==User.id)
    if user.role=="doctor":q=q.where(Patient.doctor_id==user.ref_id)
    if user.role=="patient":q=q.where(Patient.id==user.ref_id)
    return db.execute(q.order_by(Patient.first_name,Patient.last_name)).all()
def prediction_rows(db,user):
    q=select(Prediction)
    if user.role=="doctor":q=q.where(Prediction.doctor_id==user.ref_id)
    if user.role=="patient":q=q.where(Prediction.patient_id==user.ref_id,Prediction.status=="Published",Prediction.dataset!="D4")
    return db.scalars(q.order_by(Prediction.created_at.desc())).all()
def get_patient(db,user,pid,write=False):
    p=db.get(Patient,pid)
    if not p or (user.role=="doctor" and p.doctor_id!=user.ref_id) or (user.role=="patient" and p.id!=user.ref_id):
        raise HTTPException(404,"Patient not found in this workspace.")
    if write and user.role=="patient" and p.id!=user.ref_id:raise HTTPException(403,"Forbidden")
    return p
def get_prediction(db,user,pid):
    p=db.get(Prediction,pid)
    if not p or user.role=="doctor" and p.doctor_id!=user.ref_id or user.role=="patient" and (p.patient_id!=user.ref_id or p.status!="Published" or p.dataset=="D4"):
        raise HTTPException(404,"Prediction not found.")
    return p
def seed(db):
    if db.scalar(select(func.count()).select_from(User)):return
    if os.getenv("SEED_DEMO","true").lower()!="true":return
    def account(ref,name,email,role):
        u=User(id="USR-"+ref,ref_id=ref,name=name,email=email,role=role,active=True,password_hash=hash_password(DEMO_PASSWORD));db.add(u);db.flush();return u
    account("ADMIN","Taylor Ross","admin@vitalsense.demo","admin")
    for i,(first,last,specialty,email) in enumerate([("Avery","Morgan","Cardiology","doctor@vitalsense.demo"),("Priya","Nair","Endocrinology","priya@vitalsense.demo"),("Lucas","Martin","Cardiology","lucas@vitalsense.demo")],1):
        ref=f"DOC-{i:02d}";u=account(ref,"Dr. "+first+" "+last,email,"doctor")
        db.add(Doctor(id=ref,user_id=u.id,first_name=first,last_name=last,specialty=specialty,phone="",professional_id="VS-"+ref))
    db.flush()
    for i,(first,last,age,sex) in enumerate([("Emma","Wilson",55,"Female"),("James","Carter",61,"Male"),("Sofia","Alvarez",47,"Female"),("Noah","Bennett",34,"Male"),("Olivia","Chen",72,"Female"),("Liam","Reed",45,"Male")],1001):
        ref=f"P-{i}";email="patient@vitalsense.demo" if i==1001 else first.lower()+"."+last.lower()+"@vitalsense.demo"
        u=account(ref,first+" "+last,email,"patient")
        db.add(Patient(id=ref,user_id=u.id,doctor_id="DOC-01" if i<1005 else "DOC-02",first_name=first,last_name=last,dob=date(date.today().year-age,5,12),sex=sex,phone="",details={"city":"Demo City","country":"Demo Country"}))
    db.commit()
@asynccontextmanager
async def lifespan(app):
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
        db.execute(delete(LoginSession).where(LoginSession.expires_at<datetime.utcnow()));db.commit()
    # Fail at startup rather than produce fabricated scores if artifacts are invalid.
    for dataset in SCHEMAS:bundle_for(dataset)
    yield
app=FastAPI(title="VitalSense — academic research API",version="2.0",lifespan=lifespan)
app.include_router(appointments_router)
@app.middleware("http")
async def origin_check(request:Request,call_next):
    # Angular's dev proxy forwards Origin from localhost:4200. Same-site
    # cookies plus origin checks protect the local demonstration's writes.
    origin=request.headers.get("origin")
    host_origin=f"{request.url.scheme}://{request.headers.get('host','')}"
    allowed={os.getenv("FRONTEND_ORIGIN","http://localhost:4200"),"http://127.0.0.1:4200",host_origin}
    if origin and request.method not in ("GET","HEAD","OPTIONS") and origin not in allowed:
        return JSONResponse({"detail":"Untrusted origin"},status_code=403)
    return await call_next(request)
@app.get("/api/health")
def health():
    return {"status":"ok","database":engine.dialect.name,"models":list(SCHEMAS),"modelVersion":VERSION}
@app.post("/api/auth/login")
def login(body:Login,request:Request,response:Response,db:Session=Depends(get_db)):
    u=db.scalar(select(User).where(User.email==body.email.strip().lower()))
    if not u or not u.active or not verify_password(body.password,u.password_hash):raise HTTPException(401,"Invalid email or password.")
    revoke_session(request,db);issue_session(response,db,u)
    return user_json(u)
@app.get("/api/auth/me")
def me(u:User=Depends(current_user)):return user_json(u)
@app.post("/api/auth/logout")
def logout(request:Request,response:Response,db:Session=Depends(get_db)):
    revoke_session(request,db);response.delete_cookie(COOKIE,path="/");return {"ok":True}
@app.get("/api/bootstrap")
def bootstrap(
    u: User = Depends(current_user),
    db: Session = Depends(get_db)
):

    return {
        "currentUser": user_json(u),

        "users": [
            user_json(x)
            for x in db.scalars(select(User)).all()
        ] if u.role == "admin" else [user_json(u)],

        "doctors": [
            doctor_json(d, v)
            for d, v in doctor_rows(db)
        ],

        "patients": [
            patient_json(p, v, u.role)
            for p, v in patient_rows(db, u)
        ],

        "assessments": [
            prediction_json(p, u.role)
            for p in prediction_rows(db, u)
        ],

        "appointments": appointment_list(db, u)
    }
@app.get("/api/users")
def users(u:User=Depends(require("admin")),db:Session=Depends(get_db)):
    return [user_json(x) for x in db.scalars(select(User)).all()]
@app.get("/api/doctors")
def doctors(u:User=Depends(current_user),db:Session=Depends(get_db)):
    return [doctor_json(d,v) for d,v in doctor_rows(db)]
def write_doctor(db,body,d=None):
    if d is None:
        ref=uid("DOC");u=User(id="USR-"+ref,ref_id=ref,name="",email=body.email,role="doctor",active=True,password_hash=hash_password(body.password or DEMO_PASSWORD))
        check_email(db,body.email);db.add(u);db.flush();d=Doctor(id=ref,user_id=u.id);db.add(d)
    else:u=db.get(User,d.user_id);check_email(db,body.email,u.id)
    d.first_name=body.firstName;d.last_name=body.lastName;d.specialty=body.specialty;d.phone=body.phone;d.professional_id=body.professionalId
    u.name="Dr. "+body.firstName+" "+body.lastName;u.email=body.email;u.active=body.active
    if body.password:u.password_hash=hash_password(body.password)
    commit(db);return doctor_json(d,u)
@app.post("/api/doctors",status_code=201)
def create_doctor(body:DoctorInput,u:User=Depends(require("admin")),db:Session=Depends(get_db)):return write_doctor(db,body)
@app.put("/api/doctors/{did}")
def update_doctor(did:str,body:DoctorInput,u:User=Depends(require("admin")),db:Session=Depends(get_db)):
    d=db.get(Doctor,did)
    if not d:raise HTTPException(404,"Doctor not found")
    return write_doctor(db,body,d)
@app.get("/api/patients")
def patients(u:User=Depends(current_user),db:Session=Depends(get_db)):
    return [patient_json(p,v,u.role) for p,v in patient_rows(db,u)]
@app.get("/api/patients/{pid}")
def patient(pid:str,u:User=Depends(current_user),db:Session=Depends(get_db)):
    p=get_patient(db,u,pid);return patient_json(p,db.get(User,p.user_id),u.role)
def write_patient(db,actor,body,p=None):
    doctor_id=actor.ref_id if actor.role=="doctor" else body.doctorId
    if p and actor.role=="patient":doctor_id=p.doctor_id
    d=db.get(Doctor,doctor_id)
    if not d or not db.get(User,d.user_id).active:raise HTTPException(422,"Select an active doctor.")
    if p is None:
        check_email(db,body.email);ref=uid("P")
        u=User(id="USR-"+ref,ref_id=ref,name="",email=body.email,role="patient",active=True,password_hash=hash_password(body.password or DEMO_PASSWORD))
        db.add(u);db.flush();p=Patient(id=ref,user_id=u.id);db.add(p)
    else:u=db.get(User,p.user_id);check_email(db,body.email,u.id)
    p.first_name=body.firstName;p.last_name=body.lastName;p.dob=body.dob;p.sex=body.sex;p.phone=body.phone;p.doctor_id=doctor_id
    previous=p.details or {};p.details={k:(previous.get(k,"") if actor.role=="admin" and k in PRIVATE_KEYS else getattr(body,k)) for k in DETAIL_KEYS}
    u.name=body.firstName+" "+body.lastName;u.email=body.email
    if actor.role!="patient":u.active=body.active
    if body.password and actor.role!="patient":u.password_hash=hash_password(body.password)
    commit(db);return patient_json(p,u,actor.role)
@app.post("/api/patients",status_code=201)
def create_patient(body:PatientInput,u:User=Depends(require("admin","doctor")),db:Session=Depends(get_db)):return write_patient(db,u,body)
@app.put("/api/patients/{pid}")
def update_patient(pid:str,body:PatientInput,u:User=Depends(current_user),db:Session=Depends(get_db)):
    return write_patient(db,u,body,get_patient(db,u,pid,True))
@app.patch("/api/users/{user_id}/status")
def user_status(user_id:str,active:bool,u:User=Depends(require("admin")),db:Session=Depends(get_db)):
    target=db.get(User,user_id)
    if not target:raise HTTPException(404,"Account not found")
    if u.id==user_id and not active:raise HTTPException(409,"You cannot deactivate your own account.")
    target.active=active;commit(db);return user_json(target)
@app.get("/api/assessment-types")
def types(u:User=Depends(require("doctor","admin"))):return list(SCHEMAS.values())
@app.get("/api/assessment-types/{dataset}")
def schema(dataset:str,u:User=Depends(require("doctor","admin"))):
    if dataset not in SCHEMAS:raise HTTPException(404,"Only D1-D4 are connected.")
    return SCHEMAS[dataset]
@app.get("/api/predictions")
def predictions(u:User=Depends(current_user),db:Session=Depends(get_db)):
    return [prediction_json(p,u.role) for p in prediction_rows(db,u)]
@app.post("/api/predictions",status_code=201)
def predict(body:PredictInput,u:User=Depends(require("doctor")),db:Session=Depends(get_db)):
    p=get_patient(db,u,body.patientId)
    if not db.get(User,p.user_id).active:raise HTTPException(409,"Patient is archived.")
    # Infer on measurements only, without identifiers.
    values,output=infer(body.dataset,body.values)
    row=Prediction(id=uid("AS"),patient_id=p.id,doctor_id=u.ref_id,dataset=body.dataset,schema_id=SCHEMAS[body.dataset]["id"],
                   model_version=output.get("modelVersion",VERSION),inputs=values,output=output,predicted_class=output["predictedClass"],score=output["score"],threshold=output["threshold"])
    db.add(row);commit(db);return prediction_json(row,u.role)
@app.get("/api/predictions/{pid}")
def prediction(pid:str,u:User=Depends(current_user),db:Session=Depends(get_db)):
    return prediction_json(get_prediction(db,u,pid),u.role)
@app.patch("/api/predictions/{pid}/review")
def review(pid:str,body:ReviewInput,u:User=Depends(require("doctor")),db:Session=Depends(get_db)):
    p=get_prediction(db,u,pid)
    if p.status=="Published":raise HTTPException(409,"Published results cannot be edited.")
    next_status=body.status or p.status
    changed=(p.notes,p.conclusion,p.recommendations)!=(body.notes,body.conclusion,body.recommendations)
    if next_status=="Published" and (p.dataset=="D4" or p.status!="Reviewed" or changed or not body.conclusion.strip()):
        raise HTTPException(409,"Publish only a saved reviewed D1-D3 result; D4 is research-only.")
    if next_status=="Reviewed" and not body.conclusion.strip():raise HTTPException(422,"Enter a reviewed conclusion.")
    if body.status is None and changed and p.status=="Reviewed":next_status="Draft"
    p.notes=body.notes;p.conclusion=body.conclusion;p.recommendations=body.recommendations;p.status=next_status
    if next_status=="Published":p.published_at=datetime.utcnow()
    commit(db);return prediction_json(p,u.role)
@app.get("/api/statistics")
def statistics(
    u: User = Depends(current_user),
    db: Session = Depends(get_db)
):

    ps = patient_rows(db, u)
    preds = prediction_rows(db, u)
    appts = appointment_rows(db, u)

    return {
        "patients": sum(x.active for _, x in ps),

        "predictions": len(preds),

        "doctors": (
            len(doctor_rows(db))
            if u.role == "admin"
            else None
        ),

        "byDataset": [
            {
                "dataset": d,

                "count": sum(
                    p.dataset == d for p in preds
                ),

                "positive": sum(
                    p.dataset == d
                    and p.predicted_class == "Positive"
                    for p in preds
                ),

                "negative": sum(
                    p.dataset == d
                    and p.predicted_class == "Negative"
                    for p in preds
                )
            }

            for d in SCHEMAS
        ],

        "reviewStatus": {
            s: sum(p.status == s for p in preds)

            for s in (
                "Draft",
                "Reviewed",
                "Published"
            )
        },

        "appointments": len(appts),

        "appointmentStatus": {
            s: sum(a.status == s for a in appts)

            for s in (
                "Pending",
                "Confirmed",
                "Completed",
                "Cancelled"
            )
        }
    }
@app.get("/api/research")
def research(u:User=Depends(require("doctor","admin"))):
    raw=json.loads((ROOT/"research/research-data.json").read_text());ids={"D1","D2","D3","D4","D4_baseline"}
    return {k:([x for x in raw[k] if x.get("Dataset",x.get("id")) in ids] if isinstance(raw[k],list) else {a:b for a,b in raw[k].items() if a in ids}) for k in raw}
