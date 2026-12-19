"""Tests for live updates, matching, tracking, interviews, CV builder, analytics and admin oversight."""
from datetime import timedelta

import pytest
from django.utils import timezone

from apps.applications import services
from apps.applications.models import Application
from apps.interviews.models import Interview, InterviewSignal
from apps.jobs.matching import CandidateContext, context_for_profile, score
from apps.notifications.models import Notification
from apps.notifications.realtime import event_stream, make_ticket
from apps.profiles.models import Skill
from tests.conftest import add_resume, client_for, make_employer, make_user, make_vacancy

pytestmark = pytest.mark.django_db


def apply(user, vacancy):
    r = client_for(user).post(f"/api/v1/jobs/{vacancy.slug}/apply/", {}, format="json")
    assert r.status_code == 201, r.data
    return Application.objects.get(pk=r.data["id"])


# --- matching ---------------------------------------------------------------------------------

def test_match_score_explains_itself(vacancy):
    vacancy.skills.add(Skill.get_or_create_by_name("Django"))
    ctx = CandidateContext(skills={"python"}, cv_text="backend developer who built rest apis with django and postgres", years=2, city="kathmandu", province="BAGMATI", expected_salary=60000)
    result = score(ctx, vacancy)
    assert result["matched_skills"] == ["Python"] and result["cv_skills"] == ["Django"] and result["missing_skills"] == []
    assert result["score"] >= 90 and result["label"] == "Strong match"
    assert any("Found in CV text" in r for r in result["reasons"])
    assert {part["key"] for part in result["breakdown"]} >= {"skills", "role", "experience", "location", "salary"}


def test_java_cv_outscores_non_java_cv_for_java_job_with_noisy_skill_tag(vacancy):
    vacancy.title = "Java Developer"
    vacancy.experience_level = "JUNIOR"
    vacancy.skills.set([Skill.get_or_create_by_name("Skills What recruiters should understand Core Java Basic and")])

    java = score(
        CandidateContext(cv_text="Java developer with Core Java and object-oriented programming experience", years=0, city="kathmandu", province="BAGMATI", has_resume=True),
        vacancy,
    )
    non_java = score(
        CandidateContext(cv_text="Python developer with Django experience", years=1, city="Pokhara", province="GANDAKI", has_resume=True),
        vacancy,
    )

    assert java["cv_skills"] == ["Java"]
    assert java["matched_role_terms"] == ["java"]
    assert java["score"] > non_java["score"]
    assert any("matched as 'Java'" in issue for issue in java["data_issues"])


def test_application_without_attached_resume_does_not_use_default_cv(seeker):
    resume = add_resume(seeker)
    resume.text = "java developer"
    resume.save(update_fields=["text"])

    assert context_for_profile(seeker.jobseeker_profile).cv_text == "java developer"
    application_context = context_for_profile(seeker.jobseeker_profile, resume=None)
    assert application_context.cv_text == ""
    assert application_context.has_resume is False


def test_hidden_salary_is_not_used_in_matching(vacancy):
    vacancy.salary_visible = False
    vacancy.save()
    result = score(CandidateContext(skills={"python"}, expected_salary=999999), vacancy)
    assert not any("salary" in r.lower() for r in result["reasons"])


def test_job_list_shows_match_only_to_jobseekers(api, seeker, vacancy):
    seeker.jobseeker_profile.skills.add(Skill.get_or_create_by_name("Python"))
    assert "match" not in api.get("/api/v1/jobs/").data["results"][0]
    row = client_for(seeker).get("/api/v1/jobs/").data["results"][0]
    assert row["match"]["matched_skills"] == ["Python"]
    rec = client_for(seeker).get("/api/v1/jobs/recommended/").data
    assert rec["results"][0]["slug"] == vacancy.slug


def test_publishing_sends_job_alerts_to_matching_seekers(recruiter, category, seeker, other_seeker):
    seeker.jobseeker_profile.skills.add(Skill.get_or_create_by_name("Python"))
    other_seeker.jobseeker_profile.skills.add(Skill.get_or_create_by_name("Accounting"))
    draft = make_vacancy(recruiter.employer, category, status="DRAFT", published_at=None)
    r = client_for(recruiter).post(f"/api/v1/recruiter/jobs/{draft.pk}/publish/")
    assert r.status_code == 200, r.data
    assert Notification.objects.filter(recipient=seeker, type="JOB_MATCH").exists()
    assert not Notification.objects.filter(recipient=other_seeker, type="JOB_MATCH").exists()


def test_recruiter_sees_match_but_nothing_moves_automatically(seeker_with_cv, vacancy, recruiter):
    app = apply(seeker_with_cv, vacancy)
    row = client_for(recruiter).get("/api/v1/recruiter/applications/").data["results"][0]
    assert "score" in row["match"] and row["status"] == "SUBMITTED"
    assert row["match"]["breakdown"]
    app.refresh_from_db()
    assert app.status == "SUBMITTED"


def test_job_shortlist_ranks_candidates_and_never_moves_them(seeker_with_cv, vacancy, recruiter):
    python = Skill.get_or_create_by_name("Python")
    django = Skill.get_or_create_by_name("Django")
    vacancy.skills.add(django)
    seeker_with_cv.jobseeker_profile.skills.add(python, django)
    app = apply(seeker_with_cv, vacancy)

    other = make_user("partial.match@test.com")
    add_resume(other)
    other.jobseeker_profile.skills.add(python)
    lower_match = apply(other, vacancy)

    response = client_for(recruiter).get(f"/api/v1/recruiter/jobs/{vacancy.pk}/shortlist/")

    assert response.status_code == 200
    assert response.data["limit"] == "all"
    assert response.data["total_candidates"] == 2
    assert response.data["results"][0]["id"] == app.pk
    assert response.data["results"][0]["match"]["score"] > response.data["results"][1]["match"]["score"]
    assert Application.objects.get(pk=app.pk).status == "SUBMITTED"
    assert Application.objects.get(pk=lower_match.pk).status == "SUBMITTED"


def test_job_shortlist_validates_limit_and_is_scoped(seeker_with_cv, vacancy, recruiter, other_recruiter):
    invalid = client_for(recruiter).get(f"/api/v1/recruiter/jobs/{vacancy.pk}/shortlist/?limit=4")
    hidden = client_for(other_recruiter).get(f"/api/v1/recruiter/jobs/{vacancy.pk}/shortlist/")

    assert invalid.status_code == 400
    assert hidden.status_code == 404


def test_job_shortlist_all_returns_more_than_ten_applicants(seeker_with_cv, vacancy, recruiter):
    apply(seeker_with_cv, vacancy)
    for i in range(10):
        candidate = make_user(f"ranked{i}@test.com")
        add_resume(candidate)
        apply(candidate, vacancy)

    response = client_for(recruiter).get(f"/api/v1/recruiter/jobs/{vacancy.pk}/shortlist/")

    assert response.status_code == 200
    assert response.data["total_candidates"] == 11
    assert len(response.data["results"]) == 11


# --- tracking and live updates ---------------------------------------------------------------

def test_progress_shows_counts_but_never_other_applicants(seeker_with_cv, vacancy, recruiter):
    mine = apply(seeker_with_cv, vacancy)
    others = []
    for i in range(3):
        u = make_user(f"cand{i}@test.com", first_name=f"Secret{i}")
        add_resume(u)
        others.append(apply(u, vacancy))
    services.change_status(others[0], "SHORTLISTED", recruiter)
    services.change_status(mine, "SHORTLISTED", recruiter)
    r = client_for(seeker_with_cv).get(f"/api/v1/applications/{mine.pk}/")
    progress = r.data["progress"]
    assert progress["total_applicants"] == 4
    assert progress["current"] == {"status": "SHORTLISTED", "label": "Shortlisted", "count": 2, "of": 4}
    assert "Secret" not in str(r.data)
    note = Notification.objects.filter(recipient=seeker_with_cv, type="STATUS_CHANGED").latest("pk")
    assert "one of 2 candidates" in note.body and "out of 4 applicants" in note.body


def test_stream_requires_a_valid_ticket(api, seeker):
    assert api.get("/api/v1/stream/").status_code == 401
    assert api.get("/api/v1/stream/?ticket=forged").status_code == 401
    ticket = client_for(seeker).post("/api/v1/stream/ticket/").data["ticket"]
    assert ticket


def test_stream_pushes_new_notifications(seeker):
    gen = event_stream(seeker, max_seconds=0, poll=0)
    assert next(gen).startswith("retry")
    assert "event: ready" in next(gen)
    # Created after the stream opened, so it must be pushed.
    Notification.objects.create(recipient=seeker, type="JOB_MATCH", title="New job for you")
    chunks = "".join(gen)
    assert "event: notification" in chunks and "New job for you" in chunks
    assert "event: counts" in chunks and "event: bye" in chunks


def test_stream_ticket_is_bound_to_its_user(seeker, other_seeker):
    from apps.notifications.realtime import user_from_ticket

    assert user_from_ticket(make_ticket(seeker)) == seeker


# --- centralized pipeline -------------------------------------------------------------------

def test_central_pipeline_covers_all_jobs_and_is_scoped(seeker_with_cv, recruiter, other_recruiter, category):
    job_a = make_vacancy(recruiter.employer, category, title="Job A")
    job_b = make_vacancy(recruiter.employer, category, title="Job B")
    apply(seeker_with_cv, job_a)
    apply(seeker_with_cv, job_b)
    data = client_for(recruiter).get("/api/v1/recruiter/pipeline/").data
    assert data["total"] == 2 and {j["title"] for j in data["jobs"]} == {"Job A", "Job B"}
    assert client_for(other_recruiter).get("/api/v1/recruiter/pipeline/").data["total"] == 0
    only_a = client_for(recruiter).get(f"/api/v1/recruiter/pipeline/?job={job_a.pk}").data
    assert only_a["total"] == 1


# --- interviews ----------------------------------------------------------------------------

def _schedule(recruiter, app, **extra):
    data = {"starts_at": (timezone.now() + timedelta(minutes=10)).isoformat(), "duration_minutes": 30, "mode": "VIDEO", **extra}
    return client_for(recruiter).post(f"/api/v1/recruiter/applications/{app.pk}/interviews/", data, format="json")


def test_interview_needs_shortlist_and_moves_stage(seeker_with_cv, vacancy, recruiter):
    app = apply(seeker_with_cv, vacancy)
    assert _schedule(recruiter, app).status_code == 400
    services.change_status(app, "SHORTLISTED", recruiter)
    r = _schedule(recruiter, app)
    assert r.status_code == 201, r.data
    app.refresh_from_db()
    assert app.status == "INTERVIEW"
    assert Notification.objects.filter(recipient=seeker_with_cv, type="INTERVIEW_SCHEDULED").exists()
    assert client_for(seeker_with_cv).get("/api/v1/interviews/?upcoming=1").data["results"][0]["id"] == r.data["id"]


def test_interview_privacy_and_signalling(seeker_with_cv, other_seeker, vacancy, recruiter, other_recruiter):
    app = apply(seeker_with_cv, vacancy)
    services.change_status(app, "SHORTLISTED", recruiter)
    assert client_for(other_recruiter).post(f"/api/v1/recruiter/applications/{app.pk}/interviews/", {}, format="json").status_code == 404
    iid = _schedule(recruiter, app).data["id"]
    for outsider in (other_seeker, other_recruiter):
        assert client_for(outsider).get(f"/api/v1/interviews/{iid}/").status_code == 404
        assert client_for(outsider).post(f"/api/v1/interviews/{iid}/signals/", {"kind": "hello"}, format="json").status_code == 404
    join = client_for(recruiter).post(f"/api/v1/interviews/{iid}/join/").data
    assert join["role"] == "caller" and join["ice_servers"]
    assert Notification.objects.filter(recipient=seeker_with_cv, type="INTERVIEW_STARTING").exists()
    assert client_for(seeker_with_cv).post(f"/api/v1/interviews/{iid}/join/").data["role"] == "callee"
    client_for(recruiter).post(f"/api/v1/interviews/{iid}/signals/", {"kind": "offer", "payload": {"sdp": "x"}}, format="json")
    got = client_for(seeker_with_cv).get(f"/api/v1/interviews/{iid}/signals/?after=0").data
    assert [s["kind"] for s in got] == ["offer"]
    assert client_for(recruiter).get(f"/api/v1/interviews/{iid}/signals/?after=0").data == []
    assert client_for(recruiter).post(f"/api/v1/interviews/{iid}/signals/", {"kind": "evil"}, format="json").status_code == 400


def test_call_window_and_cancel(seeker_with_cv, vacancy, recruiter):
    app = apply(seeker_with_cv, vacancy)
    services.change_status(app, "SHORTLISTED", recruiter)
    later = _schedule(recruiter, app, starts_at=(timezone.now() + timedelta(days=2)).isoformat()).data["id"]
    assert client_for(recruiter).post(f"/api/v1/interviews/{later}/join/").status_code == 400
    assert client_for(seeker_with_cv).patch(f"/api/v1/interviews/{later}/", {"status": "CANCELLED"}, format="json").status_code == 403
    assert client_for(recruiter).patch(f"/api/v1/interviews/{later}/", {"status": "CANCELLED"}, format="json").data["status"] == "CANCELLED"
    assert Interview.objects.get(pk=later).status == "CANCELLED"
    assert not InterviewSignal.objects.exists()


# --- CV builder ----------------------------------------------------------------------------

def test_cv_builder_makes_a_real_pdf_and_saves_it(seeker):
    p = seeker.jobseeker_profile
    p.headline, p.summary = "Backend developer", "I build APIs."
    p.save()
    p.skills.add(Skill.get_or_create_by_name("Django"))
    c = client_for(seeker)
    r = c.put("/api/v1/profile/cv-builder/", {"template": "CLASSIC", "projects": [{"title": "JobBridge", "detail": "Final-year project"}]}, format="json")
    assert r.status_code == 200 and r.data["projects"][0]["title"] == "JobBridge"
    assert c.put("/api/v1/profile/cv-builder/", {"accent": "red"}, format="json").status_code == 400
    pdf = c.post("/api/v1/profile/cv-builder/pdf/", {}, format="json")
    assert pdf.status_code == 200 and pdf["Content-Type"] == "application/pdf" and pdf.content[:4] == b"%PDF"
    saved = c.post("/api/v1/profile/cv-builder/pdf/", {"save": True}, format="json")
    assert saved.status_code == 201 and saved.data["built_with_builder"] and saved.data["is_default"]
    resume = p.resumes.get()
    assert "django" in resume.text and "jobbridge" in resume.text
    # Saving again replaces the built CV instead of piling up copies.
    c.post("/api/v1/profile/cv-builder/pdf/", {"save": True}, format="json")
    assert p.resumes.count() == 1


def test_cv_builder_is_jobseeker_only(recruiter):
    assert client_for(recruiter).get("/api/v1/profile/cv-builder/").status_code == 403


# --- analytics and admin oversight ---------------------------------------------------------

def test_recruiter_analytics_are_scoped_and_exportable(seeker_with_cv, vacancy, recruiter, other_recruiter):
    app = apply(seeker_with_cv, vacancy)
    services.change_status(app, "SHORTLISTED", recruiter)
    data = client_for(recruiter).get("/api/v1/recruiter/analytics/?days=30").data
    assert data["totals"]["applications"] == 1
    assert [f["count"] for f in data["funnel"]][:3] == [1, 1, 1]
    assert data["per_job"][0]["shortlisted"] == 1
    assert client_for(other_recruiter).get("/api/v1/recruiter/analytics/").data["totals"]["applications"] == 0
    csv = client_for(recruiter).get("/api/v1/recruiter/exports/applications.csv")
    assert csv.status_code == 200 and "Test User" in csv.content.decode()
    assert "Test User" not in client_for(other_recruiter).get("/api/v1/recruiter/exports/applications.csv").content.decode()


def test_admin_sees_applications_without_application_notification(seeker_with_cv, vacancy, admin_user, recruiter):
    apply(seeker_with_cv, vacancy)
    assert not Notification.objects.filter(recipient=admin_user, type="ADMIN_NEW_APPLICATION").exists()
    rows = client_for(admin_user).get("/api/v1/admin/applications/").data["results"]
    assert rows[0]["vacancy_title"] == vacancy.title
    assert client_for(recruiter).get("/api/v1/admin/applications/").status_code == 403
    assert client_for(admin_user).get("/api/v1/admin/stats/").data["recent_applications"][0]["vacancy_title"] == vacancy.title
    analytics = client_for(admin_user).get("/api/v1/admin/analytics/?days=all").data
    assert analytics["totals"]["applications"] == 1
    assert client_for(recruiter).get("/api/v1/admin/analytics/").status_code == 403
    for kind in ("applications", "jobs", "users"):
        assert client_for(admin_user).get(f"/api/v1/admin/exports/{kind}.csv").status_code == 200


def test_admin_notified_about_new_company(admin_user):
    u = make_user("newrec@test.com", role="RECRUITER")
    r = client_for(u).post("/api/v1/employer/", {"name": "New Co", "description": "We hire.", "industry": "IT", "size_band": "1-10", "city": "Pokhara", "province": "GANDAKI"}, format="multipart")
    assert r.status_code == 201, r.data
    assert Notification.objects.filter(recipient=admin_user, type="ADMIN_EMPLOYER_PENDING").exists()


def test_best_match_ordering(seeker, recruiter, category):
    make_vacancy(recruiter.employer, category, title="Accountant").skills.set([Skill.get_or_create_by_name("Tally")])
    make_vacancy(recruiter.employer, category, title="Python Dev")
    seeker.jobseeker_profile.skills.add(Skill.get_or_create_by_name("Python"))
    rows = client_for(seeker).get("/api/v1/jobs/?ordering=match").data["results"]
    assert rows[0]["title"] == "Python Dev"


@pytest.mark.django_db
def test_public_stats_counts_only_real_records(api, vacancy):
    from apps.employers.models import Employer
    from apps.jobs.models import Vacancy

    r = api.get("/api/v1/stats/public/")
    assert r.status_code == 200
    assert r.data["live_jobs"] == Vacancy.objects.public().count() == 1
    assert r.data["verified_employers"] == Employer.objects.filter(verification_status="VERIFIED").count() == 1
    assert r.data["cities"] == 1
