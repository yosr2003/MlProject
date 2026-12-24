"""Inference for the NB02 datasets (D6 liver, D9 diabetes, D12 chronic kidney disease, D14 kidney stone).

Models come from NB10 (Malek Challouf): for each dataset, the ensemble model selected in NB09
(Extra Trees or LogitBoost) combined with a 5-seed ANN with a guarded weight w:
    score = (1 - w) * P_model + w * P_ann        positive if score > threshold (0.50)

The doctor enters RAW clinical values. The same row-wise rules as NB02 are applied here before the saved
preprocessing (log1p on skewed lab values, impossible zeros -> missing, missing indicators, A/G ratio).
No fit() is ever done on application data.
D13 is not connected (hidden leakage in the published file): research only.
"""
import hashlib, json, math, sys, threading
from pathlib import Path
import joblib, numpy as np, pandas as pd
from fastapi import HTTPException
from threadpoolctl import threadpool_limits

ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = ROOT / "models" / "nb02"
sys.path.insert(0, str(MODEL_DIR))          # nb02_models.py (LogitBoost) must be importable for joblib
MANIFEST = json.loads((MODEL_DIR / "manifest.json").read_text())
VERSION = MANIFEST.get("version", "NB10-NB02")


def num(key, label, sample, unit, minimum, maximum, group="Laboratory tests", optional=False):
    f = {"key": key, "label": label, "kind": "number", "sample": sample, "unit": unit, "group": group,
         "min": minimum, "max": maximum}
    if optional:
        f["optional"] = True
        f["label"] += " (optional)"
    return f


def code(key, label, sample=0, group="Medical history", optional=False):
    f = {"key": key, "label": label, "kind": "select", "options": ["0", "1"], "sample": str(sample), "group": group}
    if optional:
        f["optional"] = True
        f["label"] += " (optional)"
    return f


FIELDS = {
    "D6": [num("Age", "Age", 45, "years", 1, 120, "Patient information"),
           code("Gender", "Sex (0 = female, 1 = male)", 1, "Patient information"),
           num("TB", "Total bilirubin", 1.6, "mg/dL", 0.1, 80),
           num("DB", "Direct bilirubin", 0.5, "mg/dL", 0.05, 40),
           num("Alkphos", "Alkaline phosphatase", 210, "IU/L", 10, 3000),
           num("Sgpt", "ALT (SGPT)", 53, "IU/L", 1, 3000),
           num("Sgot", "AST (SGOT)", 61, "IU/L", 1, 6000),
           num("TP", "Total proteins", 6.5, "g/dL", 1, 12),
           num("ALB", "Albumin", 3.6, "g/dL", 0.5, 7),
           num("AG_ratio", "Albumin / globulin ratio", 1.1, "ratio", 0.1, 3, optional=True)],
    "D9": [num("Age", "Age", 33, "years", 18, 120, "Patient information"),
           num("Pregnancies", "Number of pregnancies", 2, "count", 0, 20, "Patient information"),
           num("Glucose", "Plasma glucose (2 h OGTT)", 148, "mg/dL", 1, 300),
           num("BloodPressure", "Diastolic blood pressure", 72, "mmHg", 1, 150),
           num("SkinThickness", "Triceps skin fold thickness", 35, "mm", 1, 100, optional=True),
           num("Insulin", "2-hour serum insulin", 120, "µU/mL", 1, 900, optional=True),
           num("BMI", "Body mass index", 33.6, "kg/m²", 10, 70),
           num("Pedigree", "Diabetes pedigree function", 0.63, "score", 0.05, 3)],
    "D12": [num("age", "Age", 48, "years", 1, 120, "Patient information"),
            num("bp", "Blood pressure", 80, "mmHg", 30, 200, "Patient information"),
            code("htn", "Hypertension (0 = no, 1 = yes)", 1, optional=True),
            code("dm", "Diabetes mellitus (0 = no, 1 = yes)", 0, optional=True),
            code("cad", "Coronary artery disease (0 = no, 1 = yes)", 0, optional=True),
            code("appet", "Appetite (0 = good, 1 = poor)", 0, optional=True),
            code("pe", "Pedal edema (0 = no, 1 = yes)", 0, optional=True),
            code("ane", "Anaemia (0 = no, 1 = yes)", 0, optional=True),
            num("sg", "Urine specific gravity", 1.02, "", 1.0, 1.04, "Urine examination"),
            num("al", "Albumin (urine, 0–5 scale)", 1, "grade", 0, 5, "Urine examination"),
            num("su", "Sugar (urine, 0–5 scale)", 0, "grade", 0, 5, "Urine examination", optional=True),
            code("rbc", "Red blood cells (0 = normal, 1 = abnormal)", 0, "Urine examination", optional=True),
            code("pc", "Pus cells (0 = normal, 1 = abnormal)", 0, "Urine examination", optional=True),
            code("pcc", "Pus cell clumps (0 = not present, 1 = present)", 0, "Urine examination", optional=True),
            code("ba", "Bacteria (0 = not present, 1 = present)", 0, "Urine examination", optional=True),
            num("bgr", "Random blood glucose", 121, "mg/dL", 20, 600, "Blood examination", optional=True),
            num("bu", "Blood urea", 36, "mg/dL", 1, 400, "Blood examination", optional=True),
            num("sc", "Serum creatinine", 1.2, "mg/dL", 0.1, 80, "Blood examination"),
            num("sod", "Sodium", 137, "mEq/L", 100, 170, "Blood examination", optional=True),
            num("pot", "Potassium", 4.5, "mEq/L", 2, 10, "Blood examination", optional=True),
            num("hemo", "Hemoglobin", 15.4, "g/dL", 2, 20, "Blood examination"),
            num("pcv", "Packed cell volume", 44, "%", 5, 60, "Blood examination", optional=True),
            num("wc", "White blood cell count", 7800, "cells/µL", 1000, 30000, "Blood examination", optional=True),
            num("rc", "Red blood cell count", 5.2, "millions/µL", 1, 9, "Blood examination", optional=True)],
    "D14": [num("gravity", "Urine specific gravity", 1.021, "", 1.0, 1.05, "Urine examination"),
            num("ph", "Urine pH", 5.5, "pH", 4, 9, "Urine examination"),
            num("osmo", "Osmolarity", 725, "mOsm", 100, 1500, "Urine examination"),
            num("cond", "Conductivity", 21.4, "mMho", 1, 50, "Urine examination"),
            num("urea", "Urea concentration", 398, "mmol/L", 10, 700, "Urine examination"),
            num("calc", "Calcium concentration", 6.2, "mmol/L", 0.1, 20, "Urine examination")],
}

META = {
    "D6": ("liver", "Liver disease assessment", "liver", "Patient profile and liver laboratory measurements (ILPD)."),
    "D9": ("diabetes-lab", "Laboratory diabetes assessment", "diabetes",
           "Metabolic measurements from the adult female Pima cohort."),
    "D12": ("ckd", "Chronic kidney disease assessment", "kidney",
            "Full chronic kidney assessment with blood and urine measurements."),
    "D14": ("stone", "Kidney stone assessment", "kidney", "Urine laboratory measurements (calcium oxalate crystals)."),
}
NOTES = {
    "D6": "If the A/G ratio is left empty, it is computed from total proteins and albumin. ",
    "D9": "Restricted to the original population (adult women). Leave insulin / skin thickness empty if not measured. ",
    "D12": "Optional tests may be left empty: they are imputed with the training median. D13 (reduced file) is not "
           "connected because of hidden leakage. ",
    "D14": "Very small source cohort (77 patients): demonstration only. ",
}
LOG1P = {"D6": ["TB", "DB", "Alkphos", "Sgpt", "Sgot"], "D12": ["bgr", "bu", "sc"], "D9": [], "D14": []}

SCHEMAS = {}
for d, (sid, name, cat, desc) in META.items():
    entry = MANIFEST["models"][d]
    SCHEMAS[d] = {"id": sid, "dataset": d, "name": name, "category": cat, "datasets": [d], "representative": d,
                  "description": desc, "availability": "Notebook model", "task": "binary", "fields": FIELDS[d],
                  "classes": ["Negative", "Positive"],
                  "model": f"Guarded {entry['base_model']}–ANN · NB10",
                  "note": NOTES[d] + f"Actual NB10 inference: {entry['base_model']} selected in NB09, combined with a "
                          "5-seed ANN using the guarded weight saved by the notebook. Academic demonstration, "
                          "not a diagnosis."}

lock = threading.RLock()
_cache = {}


def bundle_for(dataset):
    with lock:
        if dataset not in _cache:
            entry = MANIFEST["models"][dataset]
            path = MODEL_DIR / entry["file"]
            if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != entry["sha256"]:
                raise RuntimeError("Model artifact missing or checksum mismatch: " + dataset)
            b = joblib.load(path)
            if list(b["prep"].feature_names_in_) != b["features"] or len(b["anns"]) != 5:
                raise RuntimeError("Unexpected persisted model schema: " + dataset)
            _cache[dataset] = b
        return _cache[dataset]


def validate(dataset, values):
    out = {}
    for f in FIELDS[dataset]:
        k, v = f["key"], values.get(f["key"])
        if v is None or v == "":
            if f.get("optional"):
                out[k] = np.nan
                continue
            raise HTTPException(422, "Missing value: " + f["label"])
        if isinstance(v, bool):
            raise HTTPException(422, "Invalid value: " + k)
        try:
            n = float(v)
        except (TypeError, ValueError):
            raise HTTPException(422, "Invalid number or code: " + k)
        if not math.isfinite(n):
            raise HTTPException(422, "Invalid number: " + k)
        if f["kind"] == "select":
            if n not in (0, 1):
                raise HTTPException(422, "Unsupported code: " + k)
            out[k] = int(n)
        else:
            if n < f["min"] or n > f["max"]:
                raise HTTPException(422, f"Outside demonstration input bounds: {f['label']} ({f['min']}–{f['max']})")
            out[k] = n
    extra = set(values) - set(out)
    if extra:
        raise HTTPException(422, {"message": "Unexpected input fields", "extra": sorted(extra)})
    return out


def to_model_row(dataset, v):
    """Apply the NB02 row-wise rules to raw clinical values."""
    r = dict(v)
    if dataset == "D6":
        if r["DB"] > r["TB"]:
            raise HTTPException(422, "Direct bilirubin cannot be higher than total bilirubin.")
        if r["ALB"] >= r["TP"]:
            raise HTTPException(422, "Albumin must be lower than total proteins.")
        if np.isnan(r["AG_ratio"]):                       # not reported: computed as in NB02
            r["AG_ratio"] = r["ALB"] / (r["TP"] - r["ALB"])
    if dataset == "D9":
        r["Insulin_missing"] = int(np.isnan(r["Insulin"]))
        r["SkinThickness_missing"] = int(np.isnan(r["SkinThickness"]))
    for c in LOG1P[dataset]:
        r[c] = np.log1p(r[c])
    return r


def predict_components(b, X):
    Z = b["prep"].transform(X)
    p_base = b["base"].predict_proba(Z)[:, 1]
    A = b["scaler"].transform(Z)
    p_ann = np.mean([m.predict_proba(A)[:, 1] for m in b["anns"]], axis=0)
    return p_base, p_ann


def infer(dataset, values):
    v = validate(dataset, values)
    b = bundle_for(dataset)
    row = to_model_row(dataset, v)
    X = pd.DataFrame([row])[b["features"]]
    with lock, threadpool_limits(limits=1):
        pb, pa = predict_components(b, X)
    w = float(b["guarded_weight"])
    score = float((1 - w) * pb[0] + w * pa[0])
    threshold = float(b["threshold"])
    if not math.isfinite(score) or not 0 <= score <= 1:
        raise RuntimeError("Invalid model score")
    stored = {k: (None if isinstance(x, float) and math.isnan(x) else x) for k, x in v.items()}
    return stored, {"dataset": dataset, "artifact": MANIFEST["models"][dataset]["file"], "modelVersion": VERSION,
                    "predictedClass": "Positive" if score > threshold else "Negative",
                    "score": score * 100, "threshold": threshold * 100,
                    "baseModel": b["base_name"], "xgboostScore": float(pb[0] * 100), "annScore": float(pa[0] * 100),
                    "annWeight": w,
                    "classScores": [{"label": "Negative", "value": (1 - score) * 100},
                                    {"label": "Positive", "value": score * 100}],
                    "researchOnly": False, "actualInference": True, "contributions": []}
