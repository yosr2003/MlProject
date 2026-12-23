# VitalSense Backend — FastAPI + MySQL

API REST pour l'application Angular 21. Démonstration universitaire : utilisez
uniquement des dossiers patients fictifs. Les modèles sont de vrais artefacts
NB12, mais ils ne constituent pas des outils cliniquement validés.

## Lancement sous Windows

1. Démarrez MySQL Server et ouvrez MySQL Workbench.
2. Exécutez le fichier `setup_mysql.sql` (avec un compte administrateur MySQL).
   Remplacez les deux mots de passe exemples par votre mot de passe local.
3. Dans le terminal PowerShell ouvert dans Backend :

```powershell
Copy-Item .env.example .env
notepad .env
```

Renseignez DB_PASSWORD avec le même mot de passe que dans le SQL. Si vous
préférez votre compte MySQL habituel, renseignez DB_USER et DB_PASSWORD et
assurez-vous que la base vitalsense_db existe.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Utilisez impérativement les versions déclarées pour relire les artefacts.
Le démarrage crée les 5 tables, puis les comptes fictifs si la table users est
vide. Ne supprimez pas la base entre les exécutions.

Swagger : http://127.0.0.1:8000/docs
Vérification : http://127.0.0.1:8000/api/health doit indiquer database=mysql.
L'API refuse de démarrer si un fichier modèle est absent ou altéré.

## Entités

- User (users) : id, name, email unique, password_hash, role, active, ref_id, registered.
- Doctor (doctors) : id, user_id unique, first_name, last_name, specialty,
  phone, professional_id unique.
- Patient (patients) : id, user_id unique, doctor_id, nom, date de naissance,
  sexe, téléphone, details JSON.
- Prediction (predictions) : id, patient_id, doctor_id, dataset, schema_id,
  model_version, inputs JSON, output JSON, predicted_class, score, threshold,
  status, notes, conclusion, recommendations, created_at, published_at.
- LoginSession (login_sessions) : token_hash, user_id, expires_at.

Relations : User 1—0..1 Doctor ou Patient ; Doctor 1—N Patient ;
Patient 1—N Prediction ; Doctor 1—N Prediction ; User 1—N LoginSession.

Pas de table Dataset : D1–D4 sont des modèles enregistrés dans des fichiers
joblib, pas des dossiers patients. Les métriques historiques sont dans research/.
Les autres modules ne sont pas persistés.

## Connexion

Pas d'inscription publique, pas de JWT. La connexion vérifie le mot de passe
haché puis transmet un cookie de session HTTP-only. Le serveur conserve le
hash de l'identifiant de session dans MySQL. Les comptes créés par le médecin
ou l'administrateur ont le mot de passe de démonstration défini dans .env.

| Rôle | Email | Mot de passe initial |
|---|---|---|
| Admin | admin@vitalsense.demo | Demo123! |
| Doctor | doctor@vitalsense.demo | Demo123! |
| Patient | patient@vitalsense.demo | Demo123! |

Ces identifiants sont volontairement prévisibles pour la démo locale, pas
pour un déploiement en clinique. Si vous changez DEMO_PASSWORD, les comptes
déjà créés conservent leur mot de passe précédent.

## Endpoints

| Method | Path | Rôle |
|---|---|---|
| POST | /api/auth/login | Tous |
| GET | /api/auth/me | Connecté |
| POST | /api/auth/logout | Connecté |
| GET | /api/bootstrap | Connecté, données filtrées par rôle |
| GET | /api/users | Admin |
| PATCH | /api/users/{id}/status?active=false | Admin |
| GET | /api/doctors | Connecté |
| POST, PUT | /api/doctors, /api/doctors/{id} | Admin |
| GET | /api/patients, /api/patients/{id} | Connecté, périmètre autorisé |
| POST | /api/patients | Admin, Doctor |
| PUT | /api/patients/{id} | Connecté, périmètre autorisé |
| GET | /api/assessment-types | Admin, Doctor |
| GET | /api/assessment-types/{dataset} | Admin, Doctor |
| POST | /api/predictions | Doctor |
| GET | /api/predictions, /api/predictions/{id} | Connecté, périmètre autorisé |
| PATCH | /api/predictions/{id}/review | Doctor |
| GET | /api/statistics | Connecté, périmètre autorisé |
| GET | /api/research | Admin, Doctor |

Pour tester dans Swagger : POST /api/auth/login avec email médecin et mot de
passe Demo123!, puis GET /api/assessment-types/D1, puis POST /api/predictions :
```json
{"patientId":"P-1001","dataset":"D1","values":{"age":58,"sex":0,"cp":2,"trestbps":148,"chol":265,"fbs":0,"restecg":0,"thalach":132,"exang":1,"oldpeak":2.1,"slope":1}}
```
Les listes initiales contiennent des patients fictifs, aucune prédiction
synthétique préenregistrée. Les premières prédictions sont produites par l'API.
Le médecin peut enregistrer une conclusion puis marquer Reviewed, puis publier
D1–D3 ; le patient ne voit que ses propres rapports publiés.

## Datasets

D1 : 11 variables ; D2/D3 : 13 variables. Même parcours utilisateur mais
modèles distincts — aucune fusion des données. Les codes numériques sont ceux
des données préparées et sont différents pour certains champs. D4 utilise 11
variables du modèle D4_baseline ; pas de suivi futur. Recherche uniquement.

Voir notebook/COLAB_EXPORT.md pour la liaison de Colab aux fichiers joblib.

## Tests
```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
$env:PYTHONPATH = "."
.\.venv\Scripts\python.exe tests/test_api.py
```
Le test utilise une base SQLite en mémoire, jamais votre MySQL, et compile le
DDL MySQL. Dans notre environnement, un vrai serveur MySQL n'était pas
disponible ; la connexion à votre serveur sera à vérifier au lancement.
L'inférence des 563 lignes historiques a été comparée au NB12 (erreur maximale
1,11e-16). Les classes et les poids d'ANN ne sont pas artificiels.
