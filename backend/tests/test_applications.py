import pytest

from apps.applications.models import Application
from apps.moderation.models import AuditLog
from apps.notifications.models import Notification
from tests.conftest import add_resume, client_for, make_user

pytestmark = pytest.mark.django_db


def apply(user, vacancy, **data):
    return client_for(user).post(f"/api/v1/jobs/{vacancy.slug}/apply/", data, format="json")


def test_apply_requires_cv(seeker, vacancy):
    r = apply(seeker, vacancy)
    assert r.status_code == 400 and "resume_id" in r.data["errors"]


def test_apply_creates_history_conversation_and_notifications(seeker_with_cv, vacancy, recruiter, admin_user):
    r = apply(seeker_with_cv, vacancy, cover_letter="Hello")
    assert r.status_code == 201
    app = Application.objects.get(pk=r.data["id"])
    assert app.status == "SUBMITTED" and app.history.count() == 1 and app.conversation
    assert app.conversation.messages.count() == 0
    assert Notification.objects.filter(recipient=seeker_with_cv, type="APPLICATION_SUBMITTED").exists()
    assert Notification.objects.filter(recipient=recruiter, type="NEW_APPLICANT").exists()
    assert not Notification.objects.filter(recipient__in=[seeker_with_cv, recruiter], type="NEW_MESSAGE").exists()
    assert not Notification.objects.filter(recipient=admin_user, type="ADMIN_NEW_APPLICATION").exists()


def test_duplicate_application_prevented(seeker_with_cv, vacancy):
    assert apply(seeker_with_cv, vacancy).status_code == 201
    assert apply(seeker_with_cv, vacancy).status_code == 409


def test_reapply_allowed_after_withdraw(seeker_with_cv, vacancy):
    app_id = apply(seeker_with_cv, vacancy).data["id"]
    assert client_for(seeker_with_cv).post(f"/api/v1/applications/{app_id}/withdraw/").status_code == 200
    assert apply(seeker_with_cv, vacancy).status_code == 201


def test_cannot_apply_with_someone_elses_cv(seeker_with_cv, other_seeker, vacancy):
    other_cv = add_resume(other_seeker)
    r = apply(seeker_with_cv, vacancy, resume_id=other_cv.pk)
    assert r.status_code == 400


def test_recruiter_cannot_apply(recruiter, vacancy):
    assert client_for(recruiter).post(f"/api/v1/jobs/{vacancy.slug}/apply/").status_code == 403


def test_lifecycle_valid_and_invalid_transitions(seeker_with_cv, vacancy, recruiter):
    app_id = apply(seeker_with_cv, vacancy).data["id"]
    c = client_for(recruiter)
    url = f"/api/v1/recruiter/applications/{app_id}/status/"
    assert c.post(url, {"to_status": "OFFERED"}, format="json").status_code == 400  # cannot skip ahead
    for s in ["UNDER_REVIEW", "SHORTLISTED", "INTERVIEW", "OFFERED", "HIRED"]:
        r = c.post(url, {"to_status": s, "note": f"to {s}"}, format="json")
        assert r.status_code == 200, (s, r.data)
    assert c.post(url, {"to_status": "REJECTED"}, format="json").status_code == 400  # HIRED is final
    app = Application.objects.get(pk=app_id)
    assert list(app.history.values_list("to_status", flat=True)) == ["SUBMITTED", "UNDER_REVIEW", "SHORTLISTED", "INTERVIEW", "OFFERED", "HIRED"]
    assert AuditLog.objects.filter(action="application.status_changed").count() == 5
    assert Notification.objects.filter(recipient=seeker_with_cv, type="STATUS_CHANGED").count() == 5


def test_recruiter_cannot_set_withdrawn_or_submitted(seeker_with_cv, vacancy, recruiter):
    app_id = apply(seeker_with_cv, vacancy).data["id"]
    c = client_for(recruiter)
    for s in ["WITHDRAWN", "SUBMITTED"]:
        assert c.post(f"/api/v1/recruiter/applications/{app_id}/status/", {"to_status": s}, format="json").status_code == 400


def test_private_status_note_hidden_from_applicant(seeker_with_cv, vacancy, recruiter):
    app_id = apply(seeker_with_cv, vacancy).data["id"]
    client_for(recruiter).post(f"/api/v1/recruiter/applications/{app_id}/status/", {"to_status": "UNDER_REVIEW", "note": "internal only", "visible_to_applicant": False}, format="json")
    r = client_for(seeker_with_cv).get(f"/api/v1/applications/{app_id}/")
    assert [t["to_status"] for t in r.data["timeline"]] == ["SUBMITTED"]
    assert "recruiter_notes" not in r.data


def test_other_recruiter_cannot_see_or_move_applicant(seeker_with_cv, vacancy, other_recruiter):
    app_id = apply(seeker_with_cv, vacancy).data["id"]
    c = client_for(other_recruiter)
    assert c.get(f"/api/v1/recruiter/applications/{app_id}/").status_code == 404
    assert c.post(f"/api/v1/recruiter/applications/{app_id}/status/", {"to_status": "REJECTED"}, format="json").status_code == 404
    assert c.patch(f"/api/v1/recruiter/applications/{app_id}/", {"recruiter_notes": "x"}, format="json").status_code == 404
    assert c.get(f"/api/v1/recruiter/jobs/{vacancy.pk}/pipeline/").status_code == 404
    assert c.get("/api/v1/recruiter/applications/").data["count"] == 0


def test_other_seeker_cannot_see_or_withdraw_application(seeker_with_cv, other_seeker, vacancy):
    app_id = apply(seeker_with_cv, vacancy).data["id"]
    c = client_for(other_seeker)
    assert c.get(f"/api/v1/applications/{app_id}/").status_code == 404
    assert c.post(f"/api/v1/applications/{app_id}/withdraw/").status_code == 404


def test_cv_download_permissions(seeker_with_cv, other_seeker, vacancy, recruiter, other_recruiter, admin_user):
    cv = seeker_with_cv.jobseeker_profile.resumes.first()
    url = f"/api/v1/resumes/{cv.pk}/download/"
    assert client_for(seeker_with_cv).get(url).status_code == 200
    assert client_for(recruiter).get(url).status_code == 404  # has not applied yet
    apply(seeker_with_cv, vacancy)
    assert client_for(recruiter).get(url).status_code == 200
    assert client_for(other_recruiter).get(url).status_code == 404
    assert client_for(other_seeker).get(url).status_code == 404
    assert client_for(admin_user).get(url).status_code == 200


def test_pipeline_and_bulk_move(seeker_with_cv, other_seeker, vacancy, recruiter):
    add_resume(other_seeker)
    a1 = apply(seeker_with_cv, vacancy).data["id"]
    a2 = apply(other_seeker, vacancy).data["id"]
    c = client_for(recruiter)
    r = c.post("/api/v1/recruiter/applications/bulk-status/", {"application_ids": [a1, a2], "to_status": "SHORTLISTED"}, format="json")
    assert sorted(r.data["moved"]) == sorted([a1, a2])
    cols = {col["status"]: col["count"] for col in c.get(f"/api/v1/recruiter/jobs/{vacancy.pk}/pipeline/").data["columns"]}
    assert cols["SHORTLISTED"] == 2


def test_withdraw_blocked_after_final(seeker_with_cv, vacancy, recruiter):
    app_id = apply(seeker_with_cv, vacancy).data["id"]
    client_for(recruiter).post(f"/api/v1/recruiter/applications/{app_id}/status/", {"to_status": "REJECTED"}, format="json")
    assert client_for(seeker_with_cv).post(f"/api/v1/applications/{app_id}/withdraw/").status_code == 400


def test_closed_job_refuses_applications(seeker_with_cv, vacancy, recruiter):
    client_for(recruiter).post(f"/api/v1/recruiter/jobs/{vacancy.pk}/close/")
    assert apply(seeker_with_cv, vacancy).status_code == 404


def test_dashboards(seeker_with_cv, vacancy, recruiter):
    apply(seeker_with_cv, vacancy)
    d = client_for(seeker_with_cv).get("/api/v1/dashboard/seeker/").data
    assert d["stats"]["total"] == 1 and d["stats"]["active"] == 1
    d = client_for(recruiter).get("/api/v1/dashboard/recruiter/").data
    assert d["stats"]["total_applicants"] == 1 and d["stats"]["active_jobs"] == 1
    assert len(d["needs_attention"]) == 1
    assert client_for(seeker_with_cv).get("/api/v1/dashboard/recruiter/").status_code == 403
