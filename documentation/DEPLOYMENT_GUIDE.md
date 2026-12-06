# Deployment & Setup Guide — i-Tantra Hybrid Ecosystem

## 1. Environment Variables
Copy `.env.example` to `.env` and set strong random `JWT_SECRET_KEY`, PostgreSQL credentials, and allowed `CORS_ORIGINS`.

## 2. Option A: Docker Compose (Recommended for PostgreSQL + Redis + Web + Backend)
```powershell
docker compose up --build -d
```
- Backend API & Swagger: `http://localhost:8000/docs`
- Web Application: `http://localhost:5173`

## 3. Option B: Manual Host Setup (No Docker Required)
### Backend (Python 3.10+)
```powershell
cd backend
pip install -r requirements.txt
# Set DATABASE_URL in .env for PostgreSQL (or leave unset for local SQLite dev DB)
alembic upgrade head
uvicorn app.main:app --host 0.0.0.0 --port 8000
```
### Web (Node.js 20+)
```powershell
cd web
npm install
npm run build
npm run preview -- --port 5173
```
### Android (`i-Tantra-Hybrid.apk`)
```powershell
cd android
.\gradlew.bat testDebugUnitTest assembleDebug copyApkToHybridRoot
```
- For emulator testing against host backend: set Backend Server URL in Settings to `http://10.0.2.2:8000`.
- For physical Android devices on HTTPS/WSS: configure your `https://` backend URL in **Link & Network Settings**.
- For Firebase Cloud Messaging (FCM): place your project's `google-services.json` in `android/app/` and set `FIREBASE_CREDENTIALS_PATH` in backend `.env`.
