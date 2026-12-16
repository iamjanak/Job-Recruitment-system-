# JobBridge: Job Hiring Management System

Final-year project, B.Sc. (Hons) Computer Science, Asia Pacific University.

JobBridge is a web recruitment platform for Nepal with three roles: **jobseekers**, **recruiters** and **administrators**. It targets five problems found when reviewing MeroJob, Kumari Job, MeroRojgari and LinkedIn:

| Problem found | What JobBridge does |
|---|---|
| Poor communication between candidates and employers | One message thread per application, with unread badges and notifications |
| No visibility of application progress | A fixed status lifecycle with a stage rail and a timestamped history the applicant can see |
| Weak search and filtering | Keyword search plus filters for category, province, city, job type, work mode, experience, salary and date posted |
| Hard for recruiters to manage applicants | Per-job pipeline (board on desktop, list on mobile), bulk stage moves, private notes, "needs attention" dashboard |
| Incomplete vacancies | A job cannot be published until required fields are filled; employers must be verified by an admin first |

Round 2 adds live notifications, live application tracking with stage counts, explainable CV-to-job matching, English/Nepali, recruitment analytics with CSV reports, a central candidate pipeline, browser video/audio interviews and a CV builder. See [docs/STATUS.md](docs/STATUS.md) for details and limitations.

Matching is shown as a score with its reasons and is never used to reject, hide or move candidates automatically. Recruiters make every decision.

## Stack

- **Backend:** Python 3.12+, Django 5.2, Django REST Framework, SimpleJWT, PostgreSQL 16
- **Frontend:** React 19, Vite, Tailwind CSS v4, TanStack Query, React Router
- **Tests:** pytest + pytest-django (backend), Vitest + Testing Library (frontend)

## Folder layout

```
JHMS/
├── backend/                 Django project
│   ├── config/              settings, root URLs
│   ├── common/              shared permissions, validators, pagination, storage
│   ├── apps/
│   │   ├── accounts/        users, roles, login, JWT, password reset
│   │   ├── profiles/        jobseeker profile, education, experience, skills, CVs
│   │   ├── employers/       company profiles and verification status
│   │   ├── jobs/            vacancies, categories, search filters, saved jobs
│   │   ├── applications/    applications, status lifecycle, history, dashboards
│   │   ├── messaging/       per-application conversations
│   │   ├── notifications/   in-app notifications, live stream (SSE), email for key events
│   │   ├── interviews/      interview scheduling and WebRTC call signalling
│   │   └── moderation/      admin tools, reports, audit log
│   └── tests/               pytest suite
├── frontend/                React app
│   └── src/
│       ├── styles/tokens.css   design tokens as CSS variables
│       ├── components/         design-system components (Button, Badge, Modal, ...)
│       ├── layouts/            app shell: bottom nav < 1024px, sidebar ≥ 1024px
│       └── features/           pages grouped by role
├── docs/                    setup, API, test plan, status
└── docker-compose.yml       optional local PostgreSQL
```

## Quick start

Full instructions for Windows, macOS and Linux are in [docs/SETUP.md](docs/SETUP.md). The short version:

```bash
# 1. Database (or use your own PostgreSQL install)
docker compose up -d

# 2. Backend
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env                                   # then edit DATABASE_URL and SECRET_KEY
python manage.py migrate
python manage.py seed_categories
python manage.py seed_demo                             # optional demo data, see below
python manage.py runserver

# 3. Frontend (new terminal)
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. API docs (Swagger) are at http://localhost:8000/api/docs/.

### Demo accounts (created by `seed_demo`)

Demo data is for local testing and screenshots only. All demo accounts share the password `DemoPass#2026`.

| Role | Email |
|---|---|
| Admin | admin@demo.jobbridge.test |
| Recruiter (verified) | recruiter1@demo.jobbridge.test, recruiter2@..., recruiter3@... |
| Recruiter (awaiting verification) | recruiter4@demo.jobbridge.test |
| Jobseeker | seeker1@demo.jobbridge.test, seeker2@..., seeker3@... |

## Running tests

```bash
cd backend && pytest          # 43 tests, needs PostgreSQL running
cd frontend && npm test       # 12 tests
```

## More documentation

- [docs/SETUP.md](docs/SETUP.md): installation on each OS, environment variables, troubleshooting
- [docs/API.md](docs/API.md): endpoint reference and permission rules
- [docs/TEST_PLAN.md](docs/TEST_PLAN.md): manual test cases per role, with blank result columns
- [docs/STATUS.md](docs/STATUS.md): what is implemented, what is not, known limitations, requirement traceability
