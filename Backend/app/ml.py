"""Inference is a direct implementation of NB12 cells 187, 189 and 196.
Only load the four trusted bundled artifacts; D4 uses D4_baseline.
"""
import hashlib, json, math, threading
from pathlib import Path
import joblib, numpy as np, pandas as pd
from fastapi import HTTPException
from threadpoolctl import threadpool_limits
from xgboost import XGBClassifier
ROOT=Path(__file__).resolve().parent.parent
MANIFEST=json.loads((ROOT/"models/manifest.json").read_text())
MODEL_KEYS={"D1":"D1","D2":"D2","D3":"D3","D4":"D4_baseline"}
SCHEMA_IDS={"D1":"heart-d1","D2":"heart-d2","D3":"heart","D4":"failure"}
VERSION="NB12-20261218-165001"
def number(key,label,sample,unit,minimum=None,maximum=None,group="Clinical measurements"):
    f={"key":key,"label":label,"kind":"number","sample":sample,"unit":unit,"group":group}
    if minimum is not None:f["min"]=minimum
    if maximum is not None:f["max"]=maximum
    return f
def coded(key,label,values,sample,group="Coded measurements"):
    # Codes, not guessed clinical meanings: the three preparation schemas differ.
    return {"key":key,"label":label,"kind":"select","options":[str(x) for x in values],"sample":str(sample),"group":group}
def binary(key,label,sample=0):return coded(key,label+" (0 = no, 1 = yes)",[0,1],sample,"Medical history")
def heart_fields(d):
    return [number("age","Age",58,"years",1,120,"Patient information"),
        coded("sex","Recorded sex (0 = female, 1 = male)",[0,1],0,"Patient information"),
        coded("cp","Chest pain type (source code)",range(1,5) if d=="D1" else range(4),2),
        number("trestbps","Resting blood pressure",148,"mmHg",1,400),
        number("chol","Cholesterol",265,"mg/dL",1,1500),
        binary("fbs","Fasting blood sugar indicator",0),
        coded("restecg","Resting ECG (source code)",range(3),0),
        number("thalach","Maximum heart rate",132,"bpm",1,400),
        binary("exang","Exercise-induced angina",1),
        number("oldpeak","ST depression",2.1,"source scale",-10,20),
        coded("slope","ST slope (source code)",range(4) if d=="D1" else range(3),1),
        *([] if d=="D1" else [coded("ca","Major vessels (source code)",range(5),1),coded("thal","Thallium test (source code)",range(4),2)])]
def d4_fields():
    return [number("age","Age",65,"years",1,120,"Patient information"),
        number("creatinine_phosphokinase","Creatinine phosphokinase",582,"U/L",1,20000),
        number("ejection_fraction","Ejection fraction",38,"%",1,100),
        number("platelets","Platelets",250000,"per µL",1,2000000),
        number("serum_creatinine","Serum creatinine",1.2,"mg/dL",0.01,30),
        number("serum_sodium","Serum sodium",137,"mEq/L",1,250),
        binary("anaemia","Anaemia",0),binary("diabetes","Diabetes",0),
        binary("high_blood_pressure","High blood pressure",1),
        coded("sex","Recorded sex (0 = female, 1 = male)",[0,1],0,"Patient information"),
        binary("smoking","Smoking",0)]
SCHEMAS={}
for d in MODEL_KEYS:
    fields=d4_fields() if d=="D4" else heart_fields(d)
    SCHEMAS[d]={"id":SCHEMA_IDS[d],"dataset":d,"name":"Heart failure outcome research" if d=="D4" else "Heart disease assessment",
        "category":"cardio","datasets":[d],"representative":d,"description":"Recorded cohort outcome, baseline only" if d=="D4" else "Recorded binary class from the prepared heart dataset",
        "availability":"Research only" if d=="D4" else "Notebook model","task":"binary","fields":fields,
        "classes":["Negative","Positive"],"model":"Guarded XGBoost–ANN · "+VERSION,
        "note":"D4 uses the saved baseline model WITHOUT follow-up time. Research only, not an individual mortality forecast." if d=="D4" else
        "Actual NB12 model inference on prepared source codes. This is an academic demonstration, not a diagnosis or clinically validated risk estimate."}
lock=threading.RLock()
_cache={}
def bundle_for(dataset):
    k=MODEL_KEYS[dataset]
    with lock:
        if k not in _cache:
            path=ROOT/"models"/MANIFEST[k]["file"]
            if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest()!=MANIFEST[k]["sha256"]:
                raise RuntimeError("Model artifact missing or checksum mismatch: "+k)
            # Load XGBoost using its native, portable model format, not a pickle snapshot.
            xgb_path=ROOT/"models"/MANIFEST[k]["xgb_file"]
            if not xgb_path.is_file() or hashlib.sha256(xgb_path.read_bytes()).hexdigest()!=MANIFEST[k]["xgb_sha256"]:
                raise RuntimeError("XGBoost native model missing or checksum mismatch: "+k)
            b=joblib.load(path)
            xgb=XGBClassifier(n_jobs=1)
            xgb.load_model(str(xgb_path))
            b["xgb"]=xgb
            expected=[f["key"] for f in SCHEMAS[dataset]["fields"]]
            if list(b["prep"].feature_names_in_)!=expected or len(b["anns"])!=5:
                raise RuntimeError("Unexpected persisted model schema: "+k)
            _cache[k]=b
        return _cache[k]
def validate_values(dataset,values):
    schema=SCHEMAS[dataset]
    expected={f["key"] for f in schema["fields"]}
    if set(values)!=expected:
        raise HTTPException(422,{"message":"Incorrect input fields","missing":sorted(expected-set(values)),"extra":sorted(set(values)-expected)})
    converted={}
    for f in schema["fields"]:
        k=f["key"];v=values[k]
        if isinstance(v,bool) or v is None:raise HTTPException(422,"Missing or invalid "+k)
        try:n=float(v)
        except (ValueError,TypeError):raise HTTPException(422,"Invalid number or code: "+k)
        if not math.isfinite(n):raise HTTPException(422,"Invalid number: "+k)
        if f["kind"]=="select":
            if not n.is_integer() or str(int(n)) not in f["options"]:raise HTTPException(422,"Unsupported source code: "+k)
            converted[k]=int(n)
        else:
            if ("min" in f and n<f["min"]) or ("max" in f and n>f["max"]):raise HTTPException(422,"Outside demonstration input bounds: "+k)
            converted[k]=n
    return converted
def predict_frame(bundle,frame):
    z=np.asarray(bundle["prep"].transform(frame),dtype=float)
    a=bundle["scaler"].transform(z)
    px=np.asarray(bundle["xgb"].predict_proba(z)[:,1],dtype=float)
    pa=np.mean([m.predict_proba(a)[:,1] for m in bundle["anns"]],axis=0)
    w=float(bundle["guarded_weight"])
    return px,pa,(1-w)*px+w*pa
def infer(dataset,values):
    v=validate_values(dataset,values)
    b=bundle_for(dataset)
    with lock,threadpool_limits(limits=1):
        px,pa,final=predict_frame(b,pd.DataFrame([v],columns=list(b["prep"].feature_names_in_)))
    score=float(final[0]);threshold=float(b["threshold"])
    if not math.isfinite(score) or not 0<=score<=1:raise RuntimeError("Invalid model score")
    w=float(b["guarded_weight"])
    return v,{"dataset":dataset,"artifact":MODEL_KEYS[dataset],"modelVersion":VERSION,
        "predictedClass":"Positive" if score>threshold else "Negative",
        "score":score*100,"threshold":threshold*100,
        "xgboostScore":float(px[0]*100),"annScore":float(pa[0]*100),"annWeight":w,
        "classScores":[{"label":"Negative","value":(1-score)*100},{"label":"Positive","value":score*100}],
        "researchOnly":dataset=="D4","actualInference":True,"contributions":[]}

# --- NB02 datasets (D6, D9, D12, D14): ensemble model selected in NB09 + guarded ANN (NB10) ---
from . import ml_nb02
_heart_bundle_for, _heart_infer = bundle_for, infer
SCHEMAS.update(ml_nb02.SCHEMAS)
def bundle_for(dataset):
    return ml_nb02.bundle_for(dataset) if dataset in ml_nb02.SCHEMAS else _heart_bundle_for(dataset)
def infer(dataset, values):
    return ml_nb02.infer(dataset, values) if dataset in ml_nb02.SCHEMAS else _heart_infer(dataset, values)