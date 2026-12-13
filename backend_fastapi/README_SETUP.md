# VeriGuard Moderation — Local Setup, Execution & Testing Guide

## 1. AI Studio Runtime (Node + Express + Vite + React + Firestore + Gemini)
This workspace runs directly on port 3000 via Express (`server.ts`) and Vite (`src/`):

```bash
npm install
npm run dev
```

### Unit Tests (Pure Moderation Logic)
```bash
npx --yes tsx --test src/utils/moderationLogic.test.ts
```

### Production Build
```bash
npm run build
npm run start
```

---

## 2. Optional Python FastAPI + PostgreSQL + Celery Reference Backend (`backend_fastapi/`)
To run the standalone Python FastAPI + PostgreSQL pipeline locally:

### Prerequisites
- Python 3.11+
- PostgreSQL 15+
- Redis 7+ and `ffmpeg` installed on PATH

### Database Setup
```bash
createdb veriguard_moderation
psql -d veriguard_moderation -f backend_fastapi/schema.sql
```

### Python Environment & Server Execution
```bash
cd backend_fastapi
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example .env
# Fill in POSTGRES_PASSWORD, JWT_SECRET_KEY, and official platform OAuth credentials
uvicorn app.main:app --reload --port 8000
```

### Background Worker (Video Frame Processing)
```bash
celery -A app.celery_worker.celery_app worker --loglevel=info
```

### Sample Development Accounts (FastAPI Local Seed)
Create local bcrypt-hashed users in PostgreSQL `users` table during local development:
- **Admin**: `admin@veriguard.local` (role: `admin`)
- **Moderator**: `moderator@veriguard.local` (role: `moderator`)
- **Standard User**: `member@veriguard.local` (role: `user`)

> Note: In the live AI Studio web application, authentication uses verified Google Sign-In via Firebase Auth (`semester53rd@gmail.com` is provisioned as Admin) alongside an unauthenticated workspace preview mode.
