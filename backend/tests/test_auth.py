import re

import pytest
from django.core import mail

from apps.accounts.models import User

pytestmark = pytest.mark.django_db


def test_register_jobseeker_returns_token_and_sets_refresh_cookie(api):
    r = api.post("/api/v1/auth/register/", {"email": "New@Test.com", "first_name": "A", "last_name": "B", "password": "Str0ng!Passw0rd", "role": "JOBSEEKER"}, format="json")
    assert r.status_code == 201
    assert r.data["access"]
    assert r.data["user"]["email"] == "new@test.com"
    assert "jb_refresh" in r.cookies and r.cookies["jb_refresh"]["httponly"]
    assert User.objects.get(email="new@test.com").jobseeker_profile


def test_cannot_register_as_admin(api):
    r = api.post("/api/v1/auth/register/", {"email": "x@test.com", "first_name": "A", "last_name": "B", "password": "Str0ng!Passw0rd", "role": "ADMIN"}, format="json")
    assert r.status_code == 400
    assert "role" in r.data["errors"]


def test_register_rejects_duplicate_email_and_weak_password(api, seeker):
    r = api.post("/api/v1/auth/register/", {"email": "SEEKER@test.com", "first_name": "A", "last_name": "B", "password": "Str0ng!Passw0rd", "role": "JOBSEEKER"}, format="json")
    assert r.status_code == 400 and "email" in r.data["errors"]
    r = api.post("/api/v1/auth/register/", {"email": "weak@test.com", "first_name": "A", "last_name": "B", "password": "12345678", "role": "JOBSEEKER"}, format="json")
    assert r.status_code == 400


def test_login_refresh_logout_cycle(api, seeker):
    r = api.post("/api/v1/auth/login/", {"email": "seeker@test.com", "password": "Str0ng!Passw0rd"}, format="json")
    assert r.status_code == 200
    r2 = api.post("/api/v1/auth/refresh/")
    assert r2.status_code == 200 and r2.data["access"]
    assert api.post("/api/v1/auth/logout/").status_code == 204
    api.cookies.pop("jb_refresh", None)
    assert api.post("/api/v1/auth/refresh/").status_code == 401


def test_login_wrong_password_generic_message(api, seeker):
    r = api.post("/api/v1/auth/login/", {"email": "seeker@test.com", "password": "nope"}, format="json")
    assert r.status_code == 400 and r.data["detail"] == "Incorrect email or password."
    r = api.post("/api/v1/auth/login/", {"email": "ghost@test.com", "password": "nope"}, format="json")
    assert r.data["detail"] == "Incorrect email or password."


def test_suspended_user_cannot_login(api, seeker):
    seeker.is_active = False
    seeker.save()
    r = api.post("/api/v1/auth/login/", {"email": "seeker@test.com", "password": "Str0ng!Passw0rd"}, format="json")
    assert r.status_code == 403


def test_me_role_is_read_only(seeker):
    from tests.conftest import client_for

    c = client_for(seeker)
    r = c.patch("/api/v1/auth/me/", {"role": "ADMIN", "first_name": "Changed"}, format="json")
    assert r.status_code == 200
    seeker.refresh_from_db()
    assert seeker.role == "JOBSEEKER" and seeker.first_name == "Changed"


def test_password_reset_flow(api, seeker):
    r = api.post("/api/v1/auth/password-reset/", {"email": "seeker@test.com"}, format="json")
    assert r.status_code == 200 and len(mail.outbox) == 1
    uid, token = re.search(r"uid=([^&]+)&token=(\S+)", mail.outbox[0].body).groups()
    r = api.post("/api/v1/auth/password-reset/confirm/", {"uid": uid, "token": token, "new_password": "N3w!Passw0rd99"}, format="json")
    assert r.status_code == 200
    # Token is single-use
    r = api.post("/api/v1/auth/password-reset/confirm/", {"uid": uid, "token": token, "new_password": "An0ther!Pass99"}, format="json")
    assert r.status_code == 400
    assert api.post("/api/v1/auth/login/", {"email": "seeker@test.com", "password": "N3w!Passw0rd99"}, format="json").status_code == 200


def test_password_reset_does_not_reveal_unknown_email(api):
    r = api.post("/api/v1/auth/password-reset/", {"email": "nobody@test.com"}, format="json")
    assert r.status_code == 200 and len(mail.outbox) == 0
