r"""Check that the NB10 bundles (D6, D9, D12, D14) load and predict with the backend environment.
Run from Backend:  .\.venv\Scripts\python.exe notebook/check_nb02_models.py
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import sklearn
from app import ml_nb02

print("scikit-learn", sklearn.__version__, "| models version", ml_nb02.VERSION)
for d, schema in ml_nb02.SCHEMAS.items():
    sample = {f["key"]: f["sample"] for f in schema["fields"]}
    _, out = ml_nb02.infer(d, sample)
    print(f"{d}: OK | {out['baseModel']} + ANN (w = {out['annWeight']:.1f}) | sample -> "
          f"{out['predictedClass']} ({out['score']:.1f}%)")
