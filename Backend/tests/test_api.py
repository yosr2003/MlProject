"""Integration smoke test; isolated SQLite, never changes your MySQL database."""
import os
os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["SEED_DEMO"] = "true"
os.environ["DEMO_PASSWORD"] = "Demo123!"
from fastapi.testclient import TestClient
from sqlalchemy.schema import CreateTable
from sqlalchemy.dialects import mysql
from app.main import app
from app.database import Base
from app.ml import SCHEMAS

def login(c,role):
    r=c.post("/api/auth/login",json={"email":role+"@vitalsense.demo","password":"Demo123!"})
    assert r.status_code==200,r.text
    assert r.json()["role"]==role
    assert "httponly" in r.headers["set-cookie"].lower()
    assert "password_hash" not in r.json()

def test_full_workflow():
    for table in Base.metadata.sorted_tables:
        assert str(CreateTable(table).compile(dialect=mysql.dialect()))
    with TestClient(app) as c:
        assert c.get("/api/patients").status_code==401
        assert c.post("/api/auth/login",json={"email":"doctor@vitalsense.demo","password":"wrong"}).status_code==401
        login(c,"admin")
        r=c.post("/api/doctors",json={"firstName":"Demo","lastName":"Doctor","specialty":"Cardiology","email":"testdoctor@demo.example","professionalId":"TEST-1"})
        assert r.status_code==201,r.text
        doctor=r.json()
        r=c.post("/api/patients",json={"firstName":"Demo","lastName":"Patient","email":"testpatient@demo.example","dob":"1970-02-01","sex":"Female","doctorId":doctor["id"]})
        assert r.status_code==201,r.text
        assert c.get("/api/statistics").json()["patients"]==7
        assert c.post("/api/predictions",json={"patientId":"P-1001","dataset":"D1","values":{}}).status_code==403
        assert c.post("/api/auth/logout").status_code==200
        assert c.get("/api/bootstrap").status_code==401
        login(c,"doctor")
        assert c.get("/api/patients/"+r.json()["id"]).status_code==404
        assert c.get("/api/research").status_code==200
        saved={}
        for d,s in SCHEMAS.items():
            values={f["key"]:f["sample"] for f in s["fields"]}
            r=c.post("/api/predictions",json={"patientId":"P-1001","dataset":d,"values":values})
            assert r.status_code==201,r.text
            a=r.json();saved[d]=a
            print(d,"score",round(a["score"],4),"ANN weight",a["annWeight"])
            assert a["actualInference"] and 0<=a["score"]<=100
            assert a["predictedClass"]==("Positive" if a["score"]>a["threshold"] else "Negative")
            assert abs(a["score"]-((1-a["annWeight"])*a["xgboostScore"]+a["annWeight"]*a["annScore"]))<1e-5
        assert c.get("/api/statistics").json()["predictions"]==4
        assert c.post("/api/predictions",json={"patientId":"P-1001","dataset":"D1","values":{}}).status_code==422
        assert c.post("/api/predictions",json={"patientId":"P-1001","dataset":"D5","values":{}}).status_code==422
        fields={"conclusion":"Fictional physician review","notes":"","recommendations":""}
        for d in ("D1","D4"):
            url="/api/predictions/"+saved[d]["id"]+"/review"
            assert c.patch(url,json={**fields,"status":"Reviewed"}).status_code==200
            assert c.patch(url,json={**fields,"status":"Published"}).status_code==(200 if d=="D1" else 409)
        c.post("/api/auth/logout")
        login(c,"patient")
        records=c.get("/api/predictions").json()
        assert len(records)==1 and records[0]["dataset"]=="D1"
        assert c.get("/api/predictions/"+saved["D4"]["id"]).status_code==404
        assert c.post("/api/doctors",json={"firstName":"No","lastName":"Access","specialty":"Cardiology","email":"no@demo.example","professionalId":"NO"}).status_code==403
        assert c.get("/api/patients/P-1002").status_code==404
if __name__=="__main__":
    test_full_workflow()
    print("PASS: MySQL DDL compilation + SQLite integration workflow")
