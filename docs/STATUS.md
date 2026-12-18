# Project status

Last updated: 17 December 2026.

"Implemented" below means the code exists and has been exercised: by the automated tests listed, and by running the app locally with demo data and checking each page at 390px and 1280px. No survey or user evaluation of this system has been carried out yet; that is for you to do and report.

## Automated test results

| Suite | Command | Result |
|---|---|---|
| Backend (pytest, PostgreSQL 16) | `cd backend && pytest` | 63 passed |
| Frontend (Vitest) | `cd frontend && npm test` | 15 passed |
| Two-browser video call (Playwright, fake camera) | manual script | Connected in about 1 s; hang-up and rejoin worked |
| Frontend production build | `npm run build` | Succeeds |
| Lint | `npx oxlint src` | 0 errors, a few style warnings |

## Implemented

**Accounts and security**
- Registration as jobseeker or recruiter (admins are created with `createsuperuser` or `seed_demo`), login, logout, change password, password reset by email
- JWT access token in memory, refresh token in an httpOnly cookie with rotation and blacklisting
- Role checks on every endpoint; every private query scoped to the signed-in user (other users' data returns 404)
- Rate limiting on login, registration, password reset, applying and messaging
- Uploads checked by file signature and size, stored with random names outside the public web root, served only through permission checks
- Secrets and database credentials read from environment variables (`backend/.env`, git-ignored)

**Jobseekers**
- Onboarding, profile with headline, about, phone, skills, education, experience, completeness percentage
- Multiple CVs with a default
- Job search with keyword, category, province, city, job type, work mode, experience level, minimum salary, date posted, sorting; filters kept in the URL
- Job detail with verified company block, salary (unless hidden by employer), closing date
- Save jobs; apply with CV and cover letter; duplicate applications blocked
- Application list and detail with stage rail and timestamped status history; withdraw
- Messages with the recruiter per application; notifications with unread badge

**Recruiters**
- Company profile with logo; admin verification required before publishing
- Job form with drafts, publish (blocked while required fields are missing), close, duplicate, delete draft
- Per-job pipeline (board on desktop, list on mobile), candidates list across jobs, applicant review page with CV download; per-job top-match shortlist (3/5/10) ranked by the existing explainable score
- Stage moves restricted to the lifecycle table, with public note and private note; bulk moves
- Dashboard: active jobs, applicants this week, interviews, closing soon, "needs attention" list, pipeline totals

**Administrators**
- Overview figures, employer verification queue, user search with suspend/reactivate, job hide/unhide, report handling, category management, audit log

**Round 2 features (added 16 December 2026)**
- *Real-time notifications:* the browser keeps a Server-Sent Events connection (`/api/v1/stream/`) open. New notifications appear as toasts within about 1.5 seconds, unread badges update without a refresh, and a "Live" dot shows the connection state. Job alerts: when a job is published, open-to-work seekers whose match score is 60% or more get a "new job matches your profile" notification.
- *Real-time application tracking:* shortlist, interview and offer notifications say how many candidates are at that stage ("You are one of 5 candidates at this stage, out of 42 applicants"). The application page shows a stage funnel with counts only; no other candidate's details are exposed.
- *Smart CV and job matching (explicitly requested):* an explainable score, 0 to 100, from skills in the profile and in the CV text (60%), experience versus job level (20%), location (10%) and salary (10%, skipped when the salary is hidden). Shown with its reasons on job cards, the job page, "Recommended for you", "Best match" sorting, and as a guide for recruiters. It never moves, rejects or hides anyone.
- *Multilingual support:* English and Nepali for the whole interface (481 strings each, checked by a test), switchable from the sidebar, the mobile menu or the footer; the choice is remembered.
- *Recruitment analytics and reporting:* recruiter and admin analytics pages with period filters (7 days to all time), applications over time, hiring funnel, response time, time to hire, per-job table, top categories/employers/provinces, and CSV exports (applications, jobs, users).
- *Centralized candidate pipeline:* `/recruiter/pipeline` shows every candidate across all of a recruiter's jobs on one board or list, with job filter, search and bulk moves.
- *Interviews by video or audio call:* recruiters schedule video, audio or in-person interviews for shortlisted candidates; the candidate is notified and the application moves to Interview. Calls run peer-to-peer in the browser with WebRTC; the backend only relays the connection set-up messages. Join opens 30 minutes before the start.
- *CV builder:* builds a PDF CV from the profile plus extra sections (projects, certifications, languages, links, references), Modern or Classic template, accent colour, live preview, download, and "Use as my CV" to apply with it.
- *Admin oversight:* an Applications page and detail view (read-only, no CVs or private notes), latest applications on the overview, and admin notifications for new applications, new companies to verify, new reports and new users.
- *Landing page:* longer page with real counts from the database (hidden when zero), features, how it works, employers section, fairness section and FAQ. The tracker shown in the hero is labelled as an example.
- *Recruiter shortlist and call controls:* recruiters can inspect the top 3, 5 or 10 applicants for a job, see match reasons and open each application; ranking never changes a candidate's stage. Video interviews also support screen sharing and fullscreen.

**Design system**
- Tokens as CSS variables (`frontend/src/styles/tokens.css`) mapped into Tailwind's theme
- Components: Button, Badge, StatCard, JobCard, Timeline, Kanban board, inputs, chips, file upload, salary slider, modal, bottom sheet, confirm dialog, toasts, skeletons, empty and error states, notification bell, chat bubbles, avatar
- Bottom navigation below 1024px, sidebar at 1024px and above

## Not implemented

- Calendar invites (.ics) and email reminders before interviews.
- Recording of interview calls (deliberately not done, for privacy).
- Email verification on sign-up.
- Jobseeker-to-employer reviews or ratings.
- Offline mode: there is a web app manifest, but no service worker.
- Payments or paid features (none planned).
- Automatic screening or rejection: deliberately excluded. Matching is a readable guide only (see above).
- A machine-learning or large-language model for candidate screening: the shortlist uses the existing deterministic, explainable match score; it is not marketed as an AI decision.

## Known limitations

- **Email** uses Django's console backend by default, so reset links and notification emails are printed in the Django terminal. Configure SMTP in `.env` to send real email.
- **File storage** is the local disk (`backend/private_media/`). A production deployment would want backed-up or object storage.
- **Expired jobs** are hidden from search automatically, but their status only changes to Closed when `python manage.py close_expired_jobs` runs. Schedule it if needed.
- **Colour contrast:** the specified badge colours on their 100 tints measured 2.9 to 4.2:1, below WCAG AA for small text. Badge text therefore uses darker shades of the same hues (for example #1D4ED8 for blue). Muted grey text (#64748B) on the page background (#F4F6FA) measures about 4.4:1, slightly under AA for small text; it is used only for secondary captions.
- **Planned vs used libraries:** the plan listed React Hook Form + Zod for forms; the final code uses controlled React state with server-side validation errors shown on each field, to keep dependencies small. Vite 8 and React 19 were used instead of React 18.
- **Search** uses PostgreSQL `icontains` matching, not full-text ranking.
- **Demo data** from `seed_demo` uses `.test` email addresses and a shared password. It is for local testing only; do not run it on a public server.

- **Live updates** use Server-Sent Events. The server checks the database every 1.5 seconds per open connection, and each connection is recycled every 5 minutes. This suits a project-sized deployment; a large deployment would use Redis pub/sub or Django Channels. The development server (`runserver`) is threaded, so it works locally; in production use a threaded/async server (for example gunicorn with gthread workers).
- **Video calls** are peer-to-peer. They use a public STUN server by default, which works on most home and university networks. Some strict networks (symmetric NAT, corporate firewalls) need a TURN relay; set `WEBRTC_ICE_SERVERS` in `.env`. Group calls are not supported. Screen sharing and camera access require browser permission; browsers allow the camera only on `https://` or `localhost`.
- **Matching risks:** the score depends on how skills are written (synonyms such as "JS" vs "JavaScript" are missed), can favour candidates who list more keywords, uses location and salary which may disadvantage some groups, and only reads text-based PDF/DOCX CVs (not scanned images). For these reasons it is shown with its reasons, it is optional as a sort order, and every decision stays with the recruiter.
- **Translations:** the interface text is translated. Text written by users (job descriptions, notes, messages) and some server-generated notification text stay in the language they were written in. Generated PDF CVs use Latin fonts, so Nepali text typed into the CV builder will not render in the PDF.

## Requirements traceability

Requirements are from Tables 5 and 6 of the investigation report.

| ID | Requirement | Where it is implemented | Evidence |
|---|---|---|---|
| FR-01 | Search vacancies and sort them | `apps/jobs/filters.py`, `features/public/JobSearchPage.jsx` | `test_search_and_filters_use_real_data`; test plan B4, B5 |
| FR-02 | View vacancy information needed for decisions | `Vacancy.publish_problems()`, `JobDetailPage.jsx` | `test_recruiter_creates_draft_then_publish_validates_completeness`, `test_hidden_salary_is_not_exposed`; C2 |
| FR-03 | Apply through the platform | `apps/applications/services.submit`, `ApplyModal` | `test_apply_creates_history_conversation_and_notifications`, `test_duplicate_application_prevented`; B7, B8 |
| FR-04 | Create vacancies and pick candidates | `RecruiterVacancyViewSet`, `JobFormPage.jsx`, `JobManagePage.jsx` | `test_pipeline_and_bulk_move`; C4, C5, C9 |
| FR-05 | Manage applications and candidate information | `RecruiterApplicationViewSet`, `ApplicationReviewPage.jsx`, `CandidatesPage.jsx` | `test_cv_download_permissions`, `test_private_status_note_hidden_from_applicant`; C8, C10 |
| FR-06 | Communicate about the recruiting process | `apps/messaging`, `MessagesPage.jsx` | `test_participants_can_chat_and_get_notified`, `test_non_participants_cannot_read_or_send`; B10 |
| FR-07 | Monitor applications or the recruiting process | `lifecycle.py`, `ApplicationProgress.jsx`, dashboards, notifications | `test_lifecycle_valid_and_invalid_transitions`, `test_dashboards`; B9, C7 |
| NFR-01 | Convenient and easy to navigate | `layouts/AppShell.jsx`, design system components | Test plan E1, E2, E3 |
| NFR-02 | Accurate and timely information | `Vacancy.objects.public()`, `close_expired_jobs`, "updated X ago" labels | `test_public_list_hides_drafts_expired_hidden_and_unverified`, `test_closed_job_refuses_applications` |
| NFR-03 | Quicker, easier recruitment tasks | Default CV quick apply, bulk moves, "needs attention" list | `test_pipeline_and_bulk_move`; C9 |
| NFR-04 | Support for the recruitment process | Pipeline, history, private notes, messaging | Tests above; C5 to C8 |
| NFR-05 | Protect user privacy | Scoped querysets, private CV storage, audit log | `test_other_recruiter_cannot_see_or_move_applicant`, `test_other_seeker_cannot_see_or_withdraw_application`, `test_notifications_are_private`; A9, A10 |
| NFR-06 | Platform restrictions should not trouble users | No paywalls; clear error and empty states | Test plan B5, E4 |

## Suggested figures for your report

These are suggestions only; take the screenshots yourself from your own running copy.

1. System architecture diagram: React (browser) → Django REST API → PostgreSQL, with private file storage beside the API.
2. Entity-relationship diagram: User, JobseekerProfile, Resume, Employer, Vacancy, Application, StatusHistory, Conversation, Message, Notification, Report, AuditLog.
3. Application status state diagram (from the lifecycle table in API.md).
4. Use case diagram for the three roles.
5. Sequence diagram: jobseeker applies → recruiter moves stage → applicant notified.
6. Screenshots: job search with filters (mobile), application detail with stage rail, recruiter pipeline board (desktop), applicant review, admin verification queue, a validation error on publishing an incomplete job.
