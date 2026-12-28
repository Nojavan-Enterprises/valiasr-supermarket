# سوپرمارکت ولیعصر — Valiasr Supermarket Full-Stack (PostgreSQL + Redis + FastAPI + Next.js)

Powered by **NOJAVAN**.

## Architecture
- **Database:** PostgreSQL 16 (`psycopg` v3 + SQLAlchemy connection pooling + safe dialect-aware migrations + SQLite-to-PostgreSQL data migration script).
- **Cache:** Redis 7 with **O(1) Versioned Namespace Invalidation** (`INCR` generation counters — zero `KEYS *` blocking), live Tehran hours overlay on cached catalog, `X-Cache: HIT|MISS` headers, graceful fail-open fallback, and live health/flush controls in `/admin/settings`.
- **Backend:** FastAPI (`uvicorn`), JWT Auth, ZarinPal Sandbox v4 + COD with atomic `Idempotency-Key`, N-purchase loyalty free shipping, Tehran working hours, WebSocket Live Support Chat, Tickets, Reviews, Coupons, Analytics.
- **Frontend:** Next.js 15 TSX (`pnpm`), Digikala-style supermarket UI, Jalali (Shamsi) delivery calendar, OpenStreetMap/Leaflet pin picker + Google Maps routing, minimalist full-width Admin Console.

## Quick Start (Recommended: Docker for PostgreSQL & Redis + Native Dev)
```powershell
# 1. Start PostgreSQL 16 & Redis 7
docker compose -f docker-compose.infra.yml up -d

# 2. Backend (Terminal 1)
cd backend
Copy-Item .env.example .env
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# 3. Frontend (Terminal 2)
cd frontend
pnpm install
pnpm exec next dev -H 0.0.0.0 -p 3000
```

## Full Docker Stack (All 4 Services)
```bash
docker compose up --build -d
```

## Migrate Existing SQLite Data (`valiasr.db`) to PostgreSQL
```powershell
cd backend
python scripts/migrate_sqlite_to_postgres.py --sqlite ./valiasr.db --postgres postgresql+psycopg://valiasr:valiasr1234@127.0.0.1:5432/valiasr
```

## URLs & Default Admin
- Storefront: `http://localhost:3000`
- Admin Panel: `http://localhost:3000/admin` (`admin@valiasrmarket.ir` or `09120000000` / `valiasr1234`)
- Health Check (PG + Redis): `http://localhost:8000/api/health`
- Swagger Docs: `http://localhost:8000/docs`
