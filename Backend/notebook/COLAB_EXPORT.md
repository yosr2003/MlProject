# Relier le notebook NB12 au projet VitalSense

Les modèles du run **20261218_165001_907877** sont déjà fournis dans Backend/models.
Il n'est pas nécessaire de réentraîner ou de modifier le notebook pour démarrer.

Si vous souhaitez exporter à nouveau ces modèles, après l'exécution du notebook NB12
(cellule contenant `robust_final_bundles`), exécutez cette cellule supplémentaire :

```python
import hashlib, json, joblib, zipfile
from pathlib import Path
export_dir = Path("vitalsense_model_export")
export_dir.mkdir(exist_ok=True)
keys = ["D1", "D2", "D3", "D4_baseline"]
manifest = {}
for key in keys:
    path = export_dir / f"{key}_final_robust_bundle.joblib"
    joblib.dump(robust_final_bundles[key], path)
    manifest[key] = {"file": path.name,
                     "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
(export_dir / "manifest.json").write_text(json.dumps(manifest, indent=2))
with zipfile.ZipFile("vitalsense_models.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for path in export_dir.iterdir():
        z.write(path, path.name)
from google.colab import files
files.download("vitalsense_models.zip")
```

Après téléchargement, décompressez les fichiers dans Backend/models. Ne chargez
que les fichiers joblib fiables provenant de votre notebook : ce format peut
exécuter du code lors du chargement.

Pour une nouvelle exécution, il faut également mettre à jour la version dans
`app/ml.py` (VERSION), les métriques dans `research/` et le fichier de recherche
Angular, puis contrôler les types et codes des variables, les seuils et les
versions des dépendances. Ne remplacez pas uniquement le modèle en laissant
les métriques d'une autre exécution. La livraison est verrouillée sur le run
du 18 décembre et n'a pas besoin de cette opération.

## Inférence réelle

Le bundle contient le prétraitement, le scaler ANN, XGBoost, 5 ANN et le poids
guarded choisi sur les données de développement. L'API transforme une ligne
avec le prétraitement sauvegardé, puis applique le scaler ANN. Elle ne fait
aucun `fit()` sur les patients de l'application.

Le score final = (1-w) × XGBoost + w × moyenne des cinq ANN. NB12 utilise
strictement score > 0,50 pour sélectionner la classe positive. Le backend
normalise le score en pourcentage pour Angular ; ce n'est pas une probabilité
clinique calibrée.

D4_baseline exclut `time` (durée de suivi). Il est accessible au médecin
comme une classification expérimentale du résultat de cohorte, non comme un
pronostic individuel. La publication patient est désactivée pour D4.
