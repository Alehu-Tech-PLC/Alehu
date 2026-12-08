# Alehu Technologies PLC

> **Smart child safety systems** — a Next.js multi-role platform, Flask + PostgreSQL API, multi-sensor escalation engine, and wearable ingest path.

---

## What is Alehu?

Alehu is a child safety wearable system built in Addis Ababa, Ethiopia. The Alehu Band is worn by a child and uses on-device edge AI to detect threats (falls, geofence breaches, distress audio, silent SOS). When **2 or more sensors trigger simultaneously on the same device**, the system automatically escalates the incident to law enforcement.

---

## Architecture

```
Alehu/
├── backend/     Flask 3 API · PostgreSQL · JWT · multi-sensor escalation
├── frontend/    Next.js 15 · four role-gated dashboards · marketing site
└── docs/        PDF presentations (business + technical)
```

---

## Portals

| Portal | URL | Demo credentials |
|--------|-----|-----------------|
| Public marketing site | `/` | — |
| Guardian (general) | `/login` → `/app` | `admin@alehu.com` / `Admin123!` |
| Parent portal | `/parent/login` → `/parent` | `parent@alehu.com` / `Parent123!` |
| Officer portal | `/police_officer/login` → `/police_officer` | `officer@alehu.com` / `Officer123!` |
| Admin portal | `/admin/login` → `/admin` | `admin@alehu.com` / `Admin123!` |

---

## Running locally

### Backend

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit .env — set DATABASE_URL, SECRET_KEY, JWT_SECRET_KEY
flask db upgrade
python run.py --seed
python run.py
```

API base: `http://127.0.0.1:5000`  
Health check: `GET /api/health`

### Frontend

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
# Edit .env.local — set NEXT_PUBLIC_API_URL=http://localhost:5000/api
npm run dev
```

Site: `http://localhost:3000`

---

## Key features

### Multi-sensor escalation (core safety feature)
When **2+ different sensor types** (fall + geofence, SOS + acoustic, etc.) fire on the same child's band within a configurable time window, the system:
- Automatically escalates to the **Officer portal** with HIGH or CRITICAL threat level
- Shows GPS coordinates with a direct Google Maps dispatch link
- Provides a one-click "Close incident" to acknowledge all device alerts

### Role-based dashboards
- **Admin** — full CRUD: users, devices, customers, alerts; system-wide stats; role distribution; fleet health
- **Police Officer** — escalation command center; real-time incident feed; SOS events; GPS dispatch
- **Parent** — child wearable health; battery bars; GPS history; alert timeline
- **Guardian** — fleet overview; health scores; GPS coordinates with copy-to-clipboard

### Device health scoring
Every wearable gets a 0–100 health score:
- 40 pts — battery level
- 40 pts — recency (last seen within 24 h)
- 20 pts — online status
- -10 pts per open critical alert

### Real-time data
All dashboards auto-refresh every 15–30 seconds with live notification badges.

---

## API surface

| Area | Endpoints |
|------|-----------|
| Health | `GET /api/health` |
| Auth | `POST /api/auth/register` `login` `logout` `refresh` · `GET /me` |
| Users | Full CRUD · admin-only write |
| Customers | Full CRUD |
| Devices | Full CRUD |
| Alerts | Full CRUD · `POST /acknowledge` |
| Dashboard | `GET /summary` `/notifications` `/health-scores` |
| Police | `GET /dashboard/police/summary` `/escalations` · `POST /acknowledge-all-device/:id` |
| Parent | `GET /dashboard/parent/summary` |
| Admin | `GET /dashboard/admin/summary` `/users` · `POST /toggle-active` |
| Ingest | `POST /api/ingest/telemetry` |

---

## Color palette

| Token | Light | Dark | Use |
|-------|-------|------|-----|
| `--ink` | `#0D0D0D` | `#F0EBE5` | Primary text |
| `--canvas` | `#FAF7F4` | `#141210` | Page background |
| `--surface` | `#FFFFFF` | `#1E1B18` | Cards |
| `--accent` | `#E8637A` | `#F07588` | Rose — buttons, active states |
| `--warn` | `#C97C20` | `#E8A03A` | Gold — warnings |
| `--danger` | `#C02838` | `#F05060` | Crimson — critical alerts |

---

## Deployment

| Service | Config file | Notes |
|---------|------------|-------|
| Vercel (backend) | `backend/vercel.json` | Root dir: `backend` · Python serverless |
| Vercel (frontend) | `frontend/vercel.json` | Root dir: `frontend` · Next.js |
| Neon PostgreSQL | `.env` → `DATABASE_URL` | Cloud Postgres, free tier |

Required env vars for backend on Vercel:
```
DATABASE_URL=postgresql://...?sslmode=require
SECRET_KEY=<32-byte hex>
JWT_SECRET_KEY=<32-byte hex>
FLASK_ENV=production
CORS_ORIGINS=https://your-frontend.vercel.app
```

Required env vars for frontend on Vercel:
```
NEXT_PUBLIC_API_URL=https://your-backend.vercel.app/api
NEXT_PUBLIC_SITE_URL=https://your-frontend.vercel.app
```

---

## Documentation

Generate PDF presentations:

```powershell
cd backend
pip install reportlab
python ../docs/generate_docs.py
```

Outputs:
- `docs/Alehu_Business_Presentation.pdf`
- `docs/Alehu_Technical_Documentation.pdf`
