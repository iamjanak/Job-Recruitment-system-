from datetime import timedelta

import pytest
from django.core.management import call_command
from django.core.management.base import CommandError
from django.utils import timezone

from apps.jobs.management.commands.seed_categories import CATEGORIES
from apps.jobs.models import Category, Vacancy
from tests.conftest import client_for, make_employer, make_user, make_vacancy

pytestmark = pytest.mark.django_db


def test_seed_categories_sync_removes_unused_categories(db):
    Category.objects.create(name="Legacy category", slug="legacy-category")

    call_command("seed_categories", sync=True)

    assert set(Category.objects.values_list("name", flat=True)) == set(CATEGORIES)


def test_seed_categories_sync_refuses_to_remove_categories_used_by_jobs(recruiter, category):
    make_vacancy(recruiter.employer, category)

    with pytest.raises(CommandError, match="used by jobs"):
        call_command("seed_categories", sync=True)

    assert Category.objects.filter(pk=category.pk).exists()


def test_admin_can_create_category_without_submitting_slug(admin_user):
    response = client_for(admin_user).post(
        "/api/v1/admin/categories/",
        {"name": "Healthcare"},
        format="json",
    )

    assert response.status_code == 201
    assert response.data["slug"] == "healthcare"
    assert Category.objects.filter(name="Healthcare", slug="healthcare").exists()


def test_recruiter_cannot_create_category(recruiter):
    response = client_for(recruiter).post(
        "/api/v1/admin/categories/",
        {"name": "Healthcare"},
        format="json",
    )

    assert response.status_code == 403


def test_public_list_hides_drafts_expired_hidden_and_unverified(api, recruiter, category):
    emp = recruiter.employer
    live = make_vacancy(emp, category, title="Live job")
    make_vacancy(emp, category, title="Draft job", status=Vacancy.Status.DRAFT)
    expired = make_vacancy(emp, category, title="Expired job")
    Vacancy.objects.filter(pk=expired.pk).update(closing_date=timezone.localdate() - timedelta(days=1))
    make_vacancy(emp, category, title="Hidden job", is_hidden=True)
    pending_owner = make_user("pending@test.com", role="RECRUITER")
    make_vacancy(make_employer(pending_owner, verified=False, name="Pending Co"), category, title="Unverified job")
    r = api.get("/api/v1/jobs/")
    assert r.status_code == 200
    assert [j["title"] for j in r.data["results"]] == ["Live job"]
    assert api.get(f"/api/v1/jobs/{expired.slug}/").status_code == 404
    assert api.get(f"/api/v1/jobs/{live.slug}/").status_code == 200


def test_search_and_filters_use_real_data(api, recruiter, category):
    emp = recruiter.employer
    make_vacancy(emp, category, title="React Developer", work_mode="REMOTE", experience_level="JUNIOR", salary_min=40000, salary_max=60000)
    make_vacancy(emp, category, title="Django Developer", work_mode="ONSITE", experience_level="SENIOR", salary_min=100000, salary_max=150000, province="GANDAKI", city="Pokhara")
    titles = lambda r: sorted(j["title"] for j in r.data["results"])  # noqa: E731
    assert titles(api.get("/api/v1/jobs/?q=react")) == ["React Developer"]
    assert titles(api.get("/api/v1/jobs/?work_mode=REMOTE")) == ["React Developer"]
    assert titles(api.get("/api/v1/jobs/?experience_level=SENIOR")) == ["Django Developer"]
    assert titles(api.get("/api/v1/jobs/?province=GANDAKI")) == ["Django Developer"]
    assert titles(api.get("/api/v1/jobs/?salary_min=90000")) == ["Django Developer"]
    assert titles(api.get("/api/v1/jobs/?q=acme")) == ["Django Developer", "React Developer"]
    assert titles(api.get("/api/v1/jobs/?category=it-software&posted_within=7")) == ["Django Developer", "React Developer"]
    assert api.get("/api/v1/jobs/?ordering=-salary").data["results"][0]["title"] == "Django Developer"


def test_hidden_salary_is_not_exposed(api, recruiter, category):
    v = make_vacancy(recruiter.employer, category, salary_visible=False)
    r = api.get(f"/api/v1/jobs/{v.slug}/")
    assert r.data["salary_min"] is None and r.data["salary_max"] is None


def test_recruiter_creates_draft_then_publish_validates_completeness(recruiter, category):
    c = client_for(recruiter)
    r = c.post("/api/v1/recruiter/jobs/", {"title": "Data Analyst"}, format="json")
    assert r.status_code == 201 and r.data["status"] == "DRAFT"
    jid = r.data["id"]
    r = c.post(f"/api/v1/recruiter/jobs/{jid}/publish/")
    assert r.status_code == 400
    assert {"description", "responsibilities", "qualifications", "closing_date", "category"} <= set(r.data["errors"])
    r = c.patch(f"/api/v1/recruiter/jobs/{jid}/", {
        "description": "Analyse data", "responsibilities": "Build reports", "qualifications": "Stats degree", "category": "it-software",
        "closing_date": str(timezone.localdate() + timedelta(days=10)), "city": "Kathmandu", "province": "BAGMATI", "skills": ["SQL", "Excel"],
    }, format="json")
    assert r.status_code == 200, r.data
    r = c.post(f"/api/v1/recruiter/jobs/{jid}/publish/")
    assert r.status_code == 200 and r.data["status"] == "PUBLISHED"


def test_closing_date_and_salary_validation(recruiter):
    c = client_for(recruiter)
    r = c.post("/api/v1/recruiter/jobs/", {"title": "Bad job", "closing_date": str(timezone.localdate()), "salary_min": 9000, "salary_max": 100}, format="json")
    assert r.status_code == 400
    assert "closing_date" in r.data["errors"]


def test_unverified_employer_cannot_publish(category):
    u = make_user("newrec@test.com", role="RECRUITER")
    emp = make_employer(u, verified=False, name="New Co")
    v = make_vacancy(emp, category, status=Vacancy.Status.DRAFT, published_at=None)
    r = client_for(u).post(f"/api/v1/recruiter/jobs/{v.pk}/publish/")
    assert r.status_code == 400 and "employer" in r.data["errors"]


def test_recruiter_cannot_see_or_edit_other_employers_jobs(recruiter, other_recruiter, vacancy):
    c = client_for(other_recruiter)
    assert c.get(f"/api/v1/recruiter/jobs/{vacancy.pk}/").status_code == 404
    assert c.patch(f"/api/v1/recruiter/jobs/{vacancy.pk}/", {"title": "Hijacked"}, format="json").status_code == 404
    assert c.post(f"/api/v1/recruiter/jobs/{vacancy.pk}/close/").status_code == 404
    assert c.get("/api/v1/recruiter/jobs/").data["count"] == 0


def test_jobseeker_cannot_use_recruiter_endpoints(seeker, vacancy):
    c = client_for(seeker)
    assert c.get("/api/v1/recruiter/jobs/").status_code == 403
    assert c.post("/api/v1/recruiter/jobs/", {"title": "x"}, format="json").status_code == 403


def test_save_job_toggle(seeker, vacancy):
    c = client_for(seeker)
    assert c.post(f"/api/v1/jobs/{vacancy.slug}/save/").status_code == 200
    assert c.get("/api/v1/jobs/").data["results"][0]["is_saved"] is True
    assert c.get("/api/v1/jobs/saved/").data["count"] == 1
    c.delete(f"/api/v1/jobs/{vacancy.slug}/save/")
    assert c.get("/api/v1/jobs/saved/").data["count"] == 0
