# Setup guide

You need three things installed: **Python 3.12 or newer**, **Node.js 20.19+ or 22+**, and **PostgreSQL 14 or newer** (16 recommended). Git is optional but recommended.

## 1. Install the prerequisites

### Linux (Ubuntu/Debian)
```bash
sudo apt update
sudo apt install python3 python3-venv python3-pip postgresql postgresql-contrib
# Node.js 22 via NodeSource or nvm, for example:
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install nodejs
```

### macOS (Homebrew)
```bash
brew install python@3.12 node@22 postgresql@16
brew services start postgresql@16
```

### Windows
1. Install Python 3.12+ from python.org. Tick "Add python.exe to PATH".
2. Install Node.js 22 LTS from nodejs.org.
3. Install PostgreSQL 16 from postgresql.org (EDB installer). Remember the password you set for the `postgres` user.
4. Use PowerShell for the commands below. Where this guide says `source .venv/bin/activate`, use `.venv\Scripts\activate` instead, and use `copy` instead of `cp`.

**Alternative for any OS:** if Docker Desktop is installed, `docker compose up -d` in the project root starts PostgreSQL with database `jobhire`, user `jobhire`. Set `POSTGRES_PASSWORD` in your shell first, or it uses the placeholder in `docker-compose.yml`.

## 2. Create the database

Skip this if you used Docker. Otherwise open `psql` as the postgres superuser (`sudo -u postgres psql` on Linux, or "SQL Shell (psql)" on Windows) and run:

```sql
CREATE USER jobhire WITH PASSWORD 'choose-a-password';
CREATE DATABASE jobhire OWNER jobhire;
ALTER USER jobhire CREATEDB;   -- lets pytest create its test database
```

## 3. Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
```

Edit `backend/.env`:

| Variable | What to put |
|---|---|
| `SECRET_KEY` | A long random string. Generate one with `python -c "import secrets; print(secrets.token_urlsafe(50))"` |
| `DATABASE_URL` | `postgres://jobhire:<your password>@localhost:5432/jobhire` |
| `DEBUG` | `True` for development, `False` in production |
| `EMAIL_BACKEND` | Leave as console to print emails (password reset links, notifications) in the terminal |

`.env` is git-ignored. Never commit it.

Then:

```bash
python manage.py migrate
python manage.py seed_categories      # job categories
python manage.py seed_demo            # optional demo users, companies, jobs and applications
python manage.py createsuperuser      # optional: your own admin account
python manage.py runserver
```

The API is now at http://localhost:8000/api/v1/ and Swagger docs at http://localhost:8000/api/docs/.

**Upgrading from the first version?** Run `pip install -r requirements.txt` (adds reportlab and pypdf), `python manage.py migrate` (adds interviews and the CV builder), then `python manage.py reindex_cvs` so existing CVs are read for matching. Re-running `seed_demo` on a fresh database also works.

Optional `.env` settings for round 2:

| Variable | Default | Purpose |
|---|---|---|
| `REALTIME_POLL_SECONDS` | `1.5` | How often each live connection checks for new notifications |
| `REALTIME_STREAM_SECONDS` | `300` | How long a live connection stays open before the browser reconnects |
| `WEBRTC_ICE_SERVERS` | Google STUN | JSON list for video calls, e.g. `[{"urls":"stun:stun.l.google.com:19302"},{"urls":"turn:turn.example.com:3478","username":"u","credential":"p"}]` |

Optional scheduled task: `python manage.py close_expired_jobs` closes jobs past their closing date. Expired jobs are already hidden from search without it; run it daily with cron or Task Scheduler if you want their status to change too.

## 4. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. Vite forwards `/api` requests to Django on port 8000, so both servers must be running. If Django runs elsewhere, copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_PROXY`.

## 5. Run the tests

```bash
cd backend && pytest -q       # needs the database user to have CREATEDB
cd frontend && npm test
```

## 6. Production build (outline)

- `npm run build` writes static files to `frontend/dist/`; serve them from any static host or Nginx.
- Run Django with Gunicorn behind HTTPS, `DEBUG=False`, `SECURE_COOKIES=True`, real `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, and an SMTP `EMAIL_BACKEND`.
- Uploaded CVs live in `backend/private_media/` and are served only through permission-checked API views. Back this folder up.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `connection refused` on port 5432 | PostgreSQL is not running. Start the service or `docker compose up -d`. |
| `password authentication failed` | The password in `DATABASE_URL` does not match the database user. |
| pytest: `permission denied to create database` | Run `ALTER USER jobhire CREATEDB;` in psql. |
| Frontend shows "Network Error" | Django is not running on port 8000. |
| Logged out after refreshing the page on a different host | The refresh cookie is per host. Use `localhost` consistently, not a mix of `localhost` and `127.0.0.1`. |
