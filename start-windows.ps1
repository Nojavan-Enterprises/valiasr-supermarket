# Valiasr Supermarket — Windows Dev Launcher (PostgreSQL + Redis + FastAPI + Next.js)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

if (Get-Command docker -ErrorAction SilentlyContinue) {
  Write-Host "Starting PostgreSQL 16 & Redis 7 via Docker..." -ForegroundColor Yellow
  docker compose -f "$root\docker-compose.infra.yml" up -d
}

Write-Host "Starting Valiasr Supermarket Backend (FastAPI on 0.0.0.0:8000)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\backend'; if (!(Test-Path .env)) { Copy-Item .env.example .env }; if (!(Test-Path .venv)) { python -m venv .venv }; .\.venv\Scripts\Activate.ps1; pip install -r requirements.txt; uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"

Write-Host "Starting Valiasr Supermarket Frontend (Next.js + pnpm on 0.0.0.0:3000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; pnpm install; pnpm exec next dev -H 0.0.0.0 -p 3000"
