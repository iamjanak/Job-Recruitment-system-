import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.moderation.models import AuditLog
from apps.notifications.models import Notification
from tests.conftest import PDF, client_for, make_employer, make_user

pytestmark = pytest.mark.django_db


@pytest.fixture
def conversation_id(seeker_with_cv, vacancy):
    app_id = client_for(seeker_with_cv).post(f"/api/v1/jobs/{vacancy.slug}/apply/").data["id"]
    return client_for(seeker_with_cv).get(f"/api/v1/conversations/by-application/{app_id}/").data["id"]


def test_participants_can_chat_and_get_notified(seeker_with_cv, recruiter, conversation_id):
    url = f"/api/v1/conversations/{conversation_id}/messages/"
    seeker_client = client_for(seeker_with_cv)
    assert not Notification.objects.filter(recipient=seeker_with_cv, type="NEW_MESSAGE").exists()
    assert seeker_client.get("/api/v1/notifications/unread-count/").data["conversations"] == 0
    assert seeker_client.get("/api/v1/conversations/").data["results"][0]["unread"] == 0
    assert seeker_client.get("/api/v1/applications/").data["results"][0]["unread_messages"] == 0

    r = client_for(recruiter).post(url, {"body": "Can you interview on Monday?"}, format="json")
    assert r.status_code == 201 and r.data["is_mine"]
    assert Notification.objects.filter(recipient=seeker_with_cv, type="NEW_MESSAGE").count() == 1
    client_for(recruiter).post(url, {"body": "At 10am."}, format="json")
    assert Notification.objects.filter(recipient=seeker_with_cv, type="NEW_MESSAGE").count() == 1  # collapsed
    assert client_for(seeker_with_cv).get("/api/v1/notifications/unread-count/").data["conversations"] == 1
    r = client_for(seeker_with_cv).get(url)
    assert [m["body"] for m in r.data["messages"]] == ["Can you interview on Monday?", "At 10am."]
    assert not r.data["messages"][0]["is_mine"]
    assert client_for(seeker_with_cv).get("/api/v1/notifications/unread-count/").data["conversations"] == 0
    first_id = r.data["messages"][0]["id"]
    assert len(client_for(seeker_with_cv).get(f"{url}?after={first_id}").data["messages"]) == 1

    r = client_for(seeker_with_cv).post(url, {"body": "Thank you, I am available."}, format="json")
    assert r.status_code == 201
    assert Notification.objects.filter(recipient=recruiter, type="NEW_MESSAGE").count() == 1


def test_admin_notifications_only_include_platform_events(admin_user):
    Notification.objects.create(recipient=admin_user, type="ADMIN_NEW_APPLICATION", title="Legacy application")
    Notification.objects.create(recipient=admin_user, type="NEW_MESSAGE", title="Internal message")
    visible = Notification.objects.create(recipient=admin_user, type="ADMIN_NEW_REPORT", title="New report")

    c = client_for(admin_user)
    response = c.get("/api/v1/notifications/")
    assert {row["id"] for row in response.data["results"]} == {visible.pk}
    assert c.get("/api/v1/notifications/unread-count/").data["notifications"] == 1
    assert c.post(f"/api/v1/notifications/{visible.pk}/read/").status_code == 200
    hidden = Notification.objects.get(recipient=admin_user, type="ADMIN_NEW_APPLICATION")
    assert c.post(f"/api/v1/notifications/{hidden.pk}/read/").status_code == 404


def test_non_participants_cannot_read_or_send(other_seeker, other_recruiter, admin_user, conversation_id):
    url = f"/api/v1/conversations/{conversation_id}/messages/"
    for u in (other_seeker, other_recruiter):
        assert client_for(u).get(url).status_code == 404
        assert client_for(u).post(url, {"body": "hi"}, format="json").status_code == 404


def test_empty_message_rejected(seeker_with_cv, conversation_id):
    r = client_for(seeker_with_cv).post(f"/api/v1/conversations/{conversation_id}/messages/", {"body": "   "}, format="json")
    assert r.status_code == 400


def test_notifications_are_private(seeker_with_cv, other_seeker, conversation_id):
    n = Notification.objects.filter(recipient=seeker_with_cv).first()
    assert client_for(other_seeker).post(f"/api/v1/notifications/{n.pk}/read/").status_code == 404
    assert client_for(seeker_with_cv).post(f"/api/v1/notifications/{n.pk}/read/").status_code == 200


def test_cv_upload_validation(seeker):
    c = client_for(seeker)
    ok = c.post("/api/v1/profile/resumes/", {"file": SimpleUploadedFile("me.pdf", PDF, content_type="application/pdf")}, format="multipart")
    assert ok.status_code == 201 and ok.data["is_default"]
    fake = c.post("/api/v1/profile/resumes/", {"file": SimpleUploadedFile("evil.pdf", b"<script>", content_type="application/pdf")}, format="multipart")
    assert fake.status_code == 400
    exe = c.post("/api/v1/profile/resumes/", {"file": SimpleUploadedFile("x.exe", b"MZ", content_type="application/octet-stream")}, format="multipart")
    assert exe.status_code == 400


def test_profile_update_and_experience_validation(seeker):
    c = client_for(seeker)
    r = c.patch("/api/v1/profile/", {"headline": "Dev", "skills": ["React", "react ", "Python"]}, format="json")
    assert r.status_code == 200 and sorted(r.data["skills"]) == ["Python", "React"]
    r = c.post("/api/v1/profile/experience/", {"job_title": "Dev", "company": "X", "start_date": "2024-01-01", "end_date": "2023-01-01"}, format="json")
    assert r.status_code == 400


def test_admin_endpoints_admin_only(seeker, recruiter):
    for u in (seeker, recruiter):
        c = client_for(u)
        for url in ["/api/v1/admin/stats/", "/api/v1/admin/users/", "/api/v1/admin/employers/", "/api/v1/admin/audit-logs/", "/api/v1/admin/reports/"]:
            assert c.get(url).status_code == 403, url


def test_admin_verify_employer_and_suspend_user_are_audited(admin_user, seeker):
    owner = make_user("pend@test.com", role="RECRUITER")
    emp = make_employer(owner, verified=False, name="Pending Ltd")
    c = client_for(admin_user)
    assert c.post(f"/api/v1/admin/employers/{emp.pk}/reject/", {}, format="json").status_code == 400  # note required
    assert c.post(f"/api/v1/admin/employers/{emp.pk}/verify/", {}, format="json").status_code == 200
    emp.refresh_from_db()
    assert emp.is_verified
    assert Notification.objects.filter(recipient=owner, type="EMPLOYER_VERIFIED").exists()
    assert c.post(f"/api/v1/admin/users/{seeker.pk}/suspend/", {"reason": "spam"}, format="json").status_code == 200
    seeker.refresh_from_db()
    assert not seeker.is_active
    assert c.post(f"/api/v1/admin/users/{admin_user.pk}/suspend/", {"reason": "x"}, format="json").status_code == 400
    assert set(AuditLog.objects.values_list("action", flat=True)) >= {"employer.verified", "user.suspended"}


def test_report_and_hide_vacancy(seeker, admin_user, vacancy):
    r = client_for(seeker).post("/api/v1/reports/", {"target_type": "VACANCY", "target_id": vacancy.pk, "reason": "MISLEADING"}, format="json")
    assert r.status_code == 201
    assert client_for(seeker).post("/api/v1/reports/", {"target_type": "VACANCY", "target_id": vacancy.pk, "reason": "SPAM"}, format="json").status_code == 400
    c = client_for(admin_user)
    jobs = c.get("/api/v1/admin/jobs/").data["results"]
    assert jobs[0]["open_reports"] == 1
    assert c.post(f"/api/v1/admin/jobs/{vacancy.pk}/hide/", {"reason": "Misleading salary"}, format="json").status_code == 200
    assert client_for(seeker).get("/api/v1/jobs/").data["count"] == 0
    rid = c.get("/api/v1/admin/reports/").data["results"][0]["id"]
    assert c.post(f"/api/v1/admin/reports/{rid}/resolve/", {"note": "Hidden"}, format="json").status_code == 200
