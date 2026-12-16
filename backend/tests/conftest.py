import tempfile
from datetime import timedelta

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.employers.models import Employer
from apps.jobs.models import Category, Vacancy
from apps.profiles.models import JobseekerProfile, Resume, Skill

PDF = b"%PDF-1.4\n%test\n%%EOF\n"


@pytest.fixture(autouse=True)
def _media_and_email(settings):
    settings.MEDIA_ROOT = tempfile.mkdtemp()
    settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
    settings.REST_FRAMEWORK = {**settings.REST_FRAMEWORK, "DEFAULT_THROTTLE_CLASSES": []}


@pytest.fixture
def api():
    return APIClient()


def make_user(email, role=User.Role.JOBSEEKER, **kw):
    user = User.objects.create_user(email=email, password="Str0ng!Passw0rd", first_name=kw.pop("first_name", "Test"), last_name=kw.pop("last_name", "User"), role=role, **kw)
    if role == User.Role.JOBSEEKER:
        JobseekerProfile.objects.create(user=user)
    return user


def client_for(user):
    c = APIClient()
    c.force_authenticate(user)
    return c


@pytest.fixture
def seeker(db):
    return make_user("seeker@test.com")


@pytest.fixture
def other_seeker(db):
    return make_user("other.seeker@test.com")


@pytest.fixture
def admin_user(db):
    return User.objects.create_superuser(email="admin@test.com", password="Str0ng!Passw0rd", first_name="Ad", last_name="Min")


def make_employer(owner, verified=True, name="Acme Nepal"):
    return Employer.objects.create(owner=owner, name=name, description="We build things.", industry="IT", size_band="11-50", city="Kathmandu", province="BAGMATI", verification_status="VERIFIED" if verified else "PENDING")


@pytest.fixture
def recruiter(db):
    u = make_user("recruiter@test.com", role=User.Role.RECRUITER)
    make_employer(u)
    return u


@pytest.fixture
def other_recruiter(db):
    u = make_user("other.recruiter@test.com", role=User.Role.RECRUITER)
    make_employer(u, name="Other Co")
    return u


@pytest.fixture
def category(db):
    return Category.objects.create(name="IT & Software", slug="it-software")


def make_vacancy(employer, category, **kw):
    defaults = dict(
        title="Backend Developer", description="Build APIs.", responsibilities="Write code\nReview code", qualifications="BSc CS",
        city="Kathmandu", province="BAGMATI", closing_date=timezone.localdate() + timedelta(days=20), category=category,
        status=Vacancy.Status.PUBLISHED, published_at=timezone.now(), salary_min=50000, salary_max=80000, created_by=employer.owner,
    )
    defaults.update(kw)
    v = Vacancy.objects.create(employer=employer, **defaults)
    v.skills.set([Skill.get_or_create_by_name("Python")])
    return v


@pytest.fixture
def vacancy(recruiter, category):
    return make_vacancy(recruiter.employer, category)


def add_resume(user):
    profile = user.jobseeker_profile
    r = Resume(profile=profile, original_name="cv.pdf", size_bytes=len(PDF), is_default=True)
    r.file.save("cv.pdf", SimpleUploadedFile("cv.pdf", PDF), save=True)
    return r


@pytest.fixture
def seeker_with_cv(seeker):
    add_resume(seeker)
    return seeker
