from datetime import date
from typing import Literal, Any
from pydantic import BaseModel, ConfigDict, Field, field_validator
class Login(BaseModel):
    email: str = Field(min_length=3,max_length=254)
    password: str = Field(min_length=1,max_length=128)
class DoctorInput(BaseModel):
    model_config=ConfigDict(extra="ignore", str_strip_whitespace=True)
    firstName:str=Field(min_length=1,max_length=80)
    lastName:str=Field(min_length=1,max_length=80)
    specialty:str=Field(min_length=1,max_length=100)
    email:str=Field(min_length=3,max_length=254)
    phone:str=Field(default="",max_length=50)
    professionalId:str=Field(min_length=1,max_length=100)
    active:bool=True
    password:str|None=Field(default=None,min_length=8,max_length=128)
    @field_validator("email")
    @classmethod
    def email_valid(cls,v):
        v=v.strip().lower()
        if "@" not in v or not all(v.split("@",1)):raise ValueError("Invalid email")
        return v
class PatientInput(BaseModel):
    model_config=ConfigDict(extra="ignore",str_strip_whitespace=True)
    firstName:str=Field(min_length=1,max_length=80)
    lastName:str=Field(min_length=1,max_length=80)
    dob:date
    sex:Literal["Female","Male"]
    email:str=Field(min_length=3,max_length=254)
    phone:str=Field(default="",max_length=50)
    doctorId:str=Field(min_length=1,max_length=48)
    address:str=Field(default="",max_length=500)
    city:str=Field(default="",max_length=120)
    country:str=Field(default="",max_length=120)
    postalCode:str=Field(default="",max_length=20)
    emergencyName:str=Field(default="",max_length=160)
    emergencyPhone:str=Field(default="",max_length=50)
    bloodGroup:str=Field(default="Unknown",max_length=15)
    medicalHistory:str=Field(default="",max_length=10000)
    conditions:str=Field(default="",max_length=10000)
    allergies:str=Field(default="",max_length=10000)
    medications:str=Field(default="",max_length=10000)
    familyHistory:str=Field(default="",max_length=10000)
    observations:str=Field(default="",max_length=10000)
    smoking:str=Field(default="Unknown",max_length=50)
    active:bool=True
    password:str|None=Field(default=None,min_length=8,max_length=128)
    @field_validator("email")
    @classmethod
    def email_valid(cls,v):return DoctorInput.email_valid(v)
    @field_validator("dob")
    @classmethod
    def date_valid(cls,v):
        if v>date.today():raise ValueError("Birth date cannot be in the future")
        return v
class PredictInput(BaseModel):
    model_config=ConfigDict(extra="forbid")
    patientId:str=Field(min_length=1,max_length=48)
    dataset:Literal["D1","D2","D3","D4","D6","D9","D12","D14"]
    values:dict[str,Any]
class ReviewInput(BaseModel):
    notes:str=Field(default="",max_length=10000)
    conclusion:str=Field(default="",max_length=10000)
    recommendations:str=Field(default="",max_length=10000)
    status:Literal["Draft","Reviewed","Published"]|None=None

class AppointmentInput(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        str_strip_whitespace=True
    )

    patientId: str = Field(min_length=1, max_length=48)

    doctorId: str = Field(min_length=1, max_length=48)

    specialty: str = Field(min_length=1, max_length=100)

    date: date

    time: str = Field(
        pattern=r"^(?:[01][0-9]|2[0-3]):[0-5][0-9]$"
    )

    reason: str = Field(min_length=1, max_length=1000)


class AppointmentStatusInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal[
        "Confirmed",
        "Completed",
        "Cancelled"
    ]
