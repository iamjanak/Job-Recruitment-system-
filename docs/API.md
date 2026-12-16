# API reference

Base URL: `/api/v1/`. Interactive OpenAPI docs: `/api/docs/` (schema at `/api/schema/`).

## Conventions

- **Auth:** send `Authorization: Bearer <access token>`. Access tokens last 15 minutes. The refresh token is an httpOnly cookie (`jb_refresh`, path `/api/v1/auth/`), valid 7 days and rotated on each refresh.
- **Errors:** `{"detail": "...", "errors": {"field": ["message"]}}`.
- **Pagination:** list endpoints return `{count, next, previous, results}`, 20 per page (`?page_size=` up to 50).
- **Ownership:** every private queryset is filtered to the signed-in user. Asking for someone else's object returns **404**, so ids cannot be probed.
- **Rate limits:** login/register 10/min, password reset 5/hour, apply 30/hour, messages 60/min.

Roles: **S** = jobseeker, **R** = recruiter, **A** = admin, **Any** = public.

## Auth (`/auth/`)

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | `auth/register/` | Any | Create a JOBSEEKER or RECRUITER account (ADMIN is refused) |
| POST | `auth/login/` | Any | Email + password → access token, sets refresh cookie |
| POST | `auth/refresh/` | Cookie | New access token |
| POST | `auth/logout/` | Cookie | Blacklists the refresh token, clears cookie |
| GET/PATCH | `auth/me/` | Signed in | Current user (role is read-only) |
| POST | `auth/change-password/` | Signed in | Needs current password |
| POST | `auth/password-reset/` | Any | Emails a reset link; same response whether or not the email exists |
| POST | `auth/password-reset/confirm/` | Any | uid + token + new password |

## Jobseeker profile

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET/PATCH | `profile/` | S | Profile, skills, completeness % |
| CRUD | `profile/education/`, `profile/experience/` | S | Own entries only |
| CRUD | `profile/resumes/` | S | Upload PDF/DOCX ≤ 5 MB (checked by file signature). Cannot delete a CV attached to an open application |
| POST | `profile/resumes/{id}/make_default/` | S | Default CV for quick apply |
| GET | `resumes/{id}/download/` | Owner, recruiter the owner applied to, admin | Streams the file |
| GET | `skills/?q=` | Any | Skill suggestions |

## Employers

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET/POST/PATCH | `employer/` | R | Own company (multipart for logo, PNG/JPG/WEBP ≤ 2 MB). Starts PENDING |
| GET | `employers/{slug}/` | Any | Public company page (verified only) |
| GET | `employers/{slug}/logo/` | Any | Logo image |

## Jobs

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `categories/` | Any | Job categories |
| GET | `jobs/` | Any | Public search. Filters: `q, category, province, city, employment_type, work_mode, experience_level, salary_min, posted_within, employer, skills`; `ordering=newest|closing|salary` |
| GET | `jobs/{slug}/` | Any | Job detail (counts a view) |
| POST/DELETE | `jobs/{slug}/save/` | S | Save / unsave |
| GET | `jobs/saved/` | S | Saved jobs |
| CRUD | `recruiter/jobs/` | R | Own company's jobs. Only drafts can be deleted |
| POST | `recruiter/jobs/{id}/publish/` | R | Refused with a list of missing fields, or if the company is not verified |
| POST | `recruiter/jobs/{id}/close/` | R | Stop accepting applications |
| POST | `recruiter/jobs/{id}/duplicate/` | R | Copy as a new draft |

Only jobs that are published, not past their closing date, not hidden by a moderator, from a verified company and an active recruiter appear in public endpoints.

## Applications

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | `jobs/{slug}/apply/` | S | `resume` (own CV id), optional `cover_letter`. One open application per job |
| GET | `applications/` | S | Own applications (`?status=`) |
| GET | `applications/{id}/` | S | Detail with status history (private recruiter notes removed) |
| POST | `applications/{id}/withdraw/` | S | Allowed until a final status |
| GET | `recruiter/applications/` | R | Applicants to own company's jobs (`?job=&status=&q=`) |
| GET | `recruiter/applications/{id}/` | R | Applicant profile, CV link, full history. Marks as seen |
| POST | `recruiter/applications/{id}/status/` | R | `{to_status, note, private_note}`; must be an allowed move |
| POST | `recruiter/applications/bulk-status/` | R | `{ids, to_status, note}`; reports which moved and which were skipped |
| PATCH | `recruiter/applications/{id}/` | R | Private notes |
| GET | `recruiter/jobs/{id}/pipeline/` | R | Applicants grouped by stage |
| GET | `dashboard/seeker/`, `dashboard/recruiter/` | S / R | Dashboard figures |

### Status lifecycle

Defined once in `backend/apps/applications/lifecycle.py`.

| From | Recruiter may move to |
|---|---|
| Submitted | Under review, Shortlisted, Rejected |
| Under review | Shortlisted, Rejected |
| Shortlisted | Under review, Interview, Rejected |
| Interview | Shortlisted, Offered, Rejected |
| Offered | Interview, Hired, Rejected |
| Hired, Rejected, Withdrawn | Nothing (final) |

The applicant may withdraw from any non-final status. Every change writes a history row, notifies the applicant and adds an audit log entry.

## Messaging and notifications

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `conversations/` | S, R | Own conversations with unread counts |
| GET | `conversations/by-application/{id}/` | Participant | Conversation for an application |
| GET/POST | `conversations/{id}/messages/` | Participant | `?after=<id>` for polling; GET marks as read |
| GET | `notifications/` | Signed in | Own notifications |
| GET | `notifications/unread-count/` | Signed in | `{notifications, messages}` |
| POST | `notifications/{id}/read/`, `notifications/read-all/` | Signed in | Mark read |

## Moderation

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | `reports/` | Signed in | Report a job or company |
| GET | `admin/stats/` | A | Overview figures |
| GET | `admin/users/` | A | Search users; `suspend/`, `reactivate/` actions |
| GET | `admin/employers/` | A | `?status=`; `verify/`, `reject/` actions |
| GET | `admin/jobs/` | A | `hide/`, `unhide/` actions |
| GET | `admin/reports/` | A | `resolve/`, `dismiss/` actions |
| CRUD | `admin/categories/` | A | Job categories |
| GET | `admin/audit-logs/` | A | Read-only audit trail |

## Round 2 endpoints

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `stats/public/` | anyone | Live counts for the landing page |
| GET | `jobs/recommended/` | J | Top 10 jobs by match score (40%+), excluding jobs already applied to |
| GET | `jobs/?ordering=match` | J | Search results ordered by match score; every card includes `match` for jobseekers |
| POST | `stream/ticket/` | any signed-in | Short-lived (60 s) signed ticket for the live stream |
| GET | `stream/?ticket=` | ticket holder | Server-Sent Events: `ready`, `counts`, `notification`, `message`, `bye` |
| GET, PUT | `profile/cv-builder/` | J | Extra CV sections, template and accent colour |
| POST | `profile/cv-builder/pdf/` | J | Returns the PDF; with `{"save": true}` stores it as a CV (replaces the previous built CV) |
| GET | `recruiter/pipeline/` | R | All candidates across the recruiter's jobs by stage; `?job`, `?q`, `?sort=match`, `?include_closed=1` |
| GET | `recruiter/jobs/{id}/pipeline/?sort=match` | R | Optional match ordering inside each column |
| GET | `recruiter/analytics/?days=7\|30\|90\|365\|all` | R | Totals, applications over time, funnel, per-job table |
| GET | `recruiter/exports/{applications,jobs}.csv?days=` | R | CSV (UTF-8 with BOM, opens in Excel) |
| GET | `admin/analytics/?days=` | A | Platform totals, series, funnel, top categories/employers, jobs by province |
| GET | `admin/exports/{applications,jobs,users}.csv?days=` | A | CSV |
| GET | `admin/applications/` and `admin/applications/{id}/` | A | Read-only oversight; `?status`, `?vacancy`, `?q` |
| POST | `recruiter/applications/{id}/interviews/` | R | Schedule: `{starts_at, duration_minutes, mode: VIDEO\|AUDIO\|IN_PERSON, location, notes}`; candidate must be Shortlisted or Interview |
| GET | `interviews/` | J, R | Own interviews only; `?upcoming=1`, `?application=` |
| GET, PATCH | `interviews/{id}/` | J, R (PATCH: R) | PATCH reschedules, cancels (`status: CANCELLED`) or completes |
| POST | `interviews/{id}/join/` | J, R | Opens the call: returns role, ICE servers and the other person's name |
| GET, POST | `interviews/{id}/signals/` | J, R | WebRTC set-up messages (`hello`, `offer`, `answer`, `ice`, `bye`) between the two participants only |
