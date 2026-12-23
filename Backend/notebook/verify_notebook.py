"""Reproduce historical scores using your existing preparation files.
Run from Backend: python notebook/verify_notebook.py PATH_TO_DATASETS PATH_TO_HISTORICAL_TEST_PREDICTIONS_CSV
"""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import numpy as np
import pandas as pd
from threadpoolctl import threadpool_limits
from app.ml import bundle_for, predict_frame
root=Path(sys.argv[1])
hist=pd.read_csv(sys.argv[2])
for d in ("D1","D2","D3","D4"):
    k="D4_baseline" if d=="D4" else d
    path=root/("NB04_outputs/D4_without_time_test.csv" if d=="D4" else f"NB01_outputs/{d}_test.csv")
    x=pd.read_csv(path)
    h=hist[hist.Dataset==k]
    b=bundle_for(d)
    assert np.array_equal(x.group_id.astype(str),h.group_id.astype(str)),f"{d}: different test row ordering"
    with threadpool_limits(limits=1):
        px,pa,pr=predict_frame(b,x[list(b["prep"].feature_names_in_)])
    err=float(np.max(np.abs(pr-h["Hybrid (guarded OOF)"].to_numpy())))
    assert err<1e-8,(d,err)
    print(d,len(x),"rows, max error",err)
