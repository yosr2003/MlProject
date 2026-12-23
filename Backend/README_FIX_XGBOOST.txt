CORRECTIF VITALSENSE — XGBoost input stream corrupted

Décompresser cette archive directement dans le dossier Backend existant.
Autoriser l'écrasement de app/ml.py et models/manifest.json.
Les huit nouveaux fichiers modèles sont ajoutés dans models/.
Ne pas remplacer la base MySQL, le .env, la .venv ou le frontend.

Redémarrer depuis le dossier Backend :
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000

Le correctif remplace la désérialisation de XGBoost dans Joblib par
XGBClassifier.load_model() sur les fichiers JSON natifs. Les modèles
ANN, le prétraitement, les poids et les seuils sont strictement conservés.
Le modèle XGBoost est exporté avec save_model(), sans entraînement.
Les fichiers .joblib d'origine peuvent rester dans models/ : ils ne
sont plus utilisés. Ne pas remplacer le nouveau manifest par l'ancien.

Validation : les 563 lignes de test originales donnent exactement les
mêmes scores XGBoost, ANN et hybrides avant et après conversion.
Test effectué sur Linux ; le lancement Windows reste à vérifier.
