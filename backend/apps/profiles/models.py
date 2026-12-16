from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models.functions import Lower

from common.choices import Province
from common.models import TimeStampedModel
from common.storage import cv_upload_path
from common.validators import validate_cv_file


class Skill(models.Model):
    name = models.CharField(max_length=60)

    class Meta:
        ordering = ["name"]
        constraints = [models.UniqueConstraint(Lower("name"), name="skill_name_ci_unique")]

    def __str__(self):
        return self.name

    @classmethod
    def get_or_create_by_name(cls, name):
        name = " ".join(name.split())[:60]
        existing = cls.objects.filter(name__iexact=name).first()
        return existing or cls.objects.create(name=name)


class JobseekerProfile(TimeStampedModel):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="jobseeker_profile")
    headline = models.CharField(max_length=120, blank=True)
    summary = models.TextField(max_length=2000, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    city = models.CharField(max_length=80, blank=True)
    province = models.CharField(max_length=20, choices=Province.choices, blank=True)
    expected_salary = models.PositiveIntegerField(null=True, blank=True, validators=[MaxValueValidator(10_000_000)])
    years_experience = models.PositiveSmallIntegerField(default=0, validators=[MinValueValidator(0), MaxValueValidator(60)])
    open_to_work = models.BooleanField(default=True)
    skills = models.ManyToManyField(Skill, blank=True, related_name="profiles")

    def __str__(self):
        return f"Profile of {self.user}"

    @property
    def completeness(self):
        """Percentage of key profile sections filled, shown as a progress meter."""
        checks = [
            bool(self.headline),
            bool(self.summary),
            bool(self.city and self.province),
            bool(self.phone),
            self.skills.exists(),
            self.education.exists(),
            self.experience.exists() or self.years_experience == 0,
            self.resumes.exists(),
        ]
        return round(100 * sum(checks) / len(checks))


class Education(TimeStampedModel):
    profile = models.ForeignKey(JobseekerProfile, on_delete=models.CASCADE, related_name="education")
    institution = models.CharField(max_length=150)
    qualification = models.CharField(max_length=120)
    field_of_study = models.CharField(max_length=120, blank=True)
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    grade = models.CharField(max_length=40, blank=True)

    class Meta:
        ordering = ["-start_date"]


class Experience(TimeStampedModel):
    profile = models.ForeignKey(JobseekerProfile, on_delete=models.CASCADE, related_name="experience")
    job_title = models.CharField(max_length=120)
    company = models.CharField(max_length=150)
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    is_current = models.BooleanField(default=False)
    description = models.TextField(max_length=2000, blank=True)

    class Meta:
        ordering = ["-start_date"]


class Resume(models.Model):
    profile = models.ForeignKey(JobseekerProfile, on_delete=models.CASCADE, related_name="resumes")
    file = models.FileField(upload_to=cv_upload_path, validators=[validate_cv_file])
    original_name = models.CharField(max_length=200)
    size_bytes = models.PositiveIntegerField()
    is_default = models.BooleanField(default=False)
    uploaded_at = models.DateTimeField(auto_now_add=True)
    built_with_builder = models.BooleanField(default=False)
    text = models.TextField(blank=True, editable=False, help_text="Extracted plain text, used only for skill matching")

    class Meta:
        ordering = ["-is_default", "-uploaded_at"]

    def __str__(self):
        return self.original_name


class CVBuilderDraft(TimeStampedModel):
    """Extra CV sections that are not part of the profile. The rest of the CV is read from the profile."""

    class Template(models.TextChoices):
        CLASSIC = "CLASSIC", "Classic"
        MODERN = "MODERN", "Modern"

    profile = models.OneToOneField(JobseekerProfile, on_delete=models.CASCADE, related_name="cv_draft")
    template = models.CharField(max_length=10, choices=Template.choices, default=Template.MODERN)
    accent = models.CharField(max_length=7, default="#2563EB")
    # Lists of {"title", "detail"} or plain strings; validated in the serializer.
    projects = models.JSONField(default=list, blank=True)
    certifications = models.JSONField(default=list, blank=True)
    languages = models.JSONField(default=list, blank=True)
    links = models.JSONField(default=list, blank=True)
    references = models.CharField(max_length=300, blank=True, default="Available on request")
