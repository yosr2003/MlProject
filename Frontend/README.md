# Angular Frontend
Use Node.js 24, npm ci, then npm start. Keep the FastAPI server running at
127.0.0.1:8000 and open http://localhost:4200/login. The Angular dev proxy
(proxy.conf.json) forwards /api. The app uses same-origin session cookies,
no JWT or public registration. See ../README.md and ../Backend/README.md.

npm run build compiles the production UI. For hosting outside development,
configure a reverse proxy to forward /api to FastAPI over the same origin.
This local academic demo is not designed for real clinical deployment.
