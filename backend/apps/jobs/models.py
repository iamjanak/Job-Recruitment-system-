from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone
from django.utils.text import slugify

from apps.employers.models import Employer
from apps.profiles.models import Skill
from common.choices import Province
from common.models import TimeStampedModel


class Category(models.Model):
    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=90, unique=True)
    icon = models.CharField(max_length=40, blank=True, help_text="Lucide icon name")

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "categories"

    def __str__(self):
        return self.name


class VacancyQuerySet(models.QuerySet):
    def public(self):
        """What jobseekers and anonymous visitors may see: published, not expired, verified employer, not hidden."""
        today = timezone.localdate()
        return self.filter(
            status=Vacancy.Status.PUBLISHED,
            closing_date__gte=today,
            is_hidden=False,
            employer__verification_status=Employer.Verification.VERIFIED,
            employer__owner__is_active=True,
        )


class Vacancy(TimeStampedModel):
    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        PUBLISHED = "PUBLISHED", "Published"
        CLOSED = "CLOSED", "Closed"

    class EmploymentType(models.TextChoices):
        FULL_TIME = "FULL_TIME", "Full-time"
        PART_TIME = "PART_TIME", "Part-time"
        CONTRACT = "CONTRACT", "Contract"
        INTERNSHIP = "INTERNSHIP", "Internship"
        TEMPORARY = "TEMPORARY", "Temporary"

    class WorkMode(models.TextChoices):
        ONSITE = "ONSITE", "On-site"
        REMOTE = "REMOTE", "Remote"
        HYBRID = "HYBRID", "Hybrid"

    class ExperienceLevel(models.TextChoices):
        ENTRY = "ENTRY", "Entry level (0-1 yrs)"
        JUNIOR = "JUNIOR", "Junior (1-3 yrs)"
        MID = "MID", "Mid level (3-5 yrs)"
        SENIOR = "SENIOR", "Senior (5+ yrs)"
        LEAD = "LEAD", "Lead / Manager"

    employer = models.ForeignKey(Employer, on_delete=models.CASCADE, related_name="vacancies")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="vacancies", null=True, blank=True)
    title = models.CharField(max_length=120)
    slug = models.SlugField(max_length=150, unique=True)
    summary = models.CharField(max_length=300, blank=True)
    description = models.TextField(max_length=6000, blank=True)
    responsibilities = models.TextField(max_length=4000, blank=True, help_text="One per line")
    qualifications = models.TextField(max_length=4000, blank=True, help_text="One per line")
    benefits = models.TextField(max_length=2000, blank=True, help_text="One per line")
    skills = models.ManyToManyField(Skill, blank=True, related_name="vacancies")
    employment_type = models.CharField(max_length=20, choices=EmploymentType.choices, default=EmploymentType.FULL_TIME)
    work_mode = models.CharField(max_length=10, choices=WorkMode.choices, default=WorkMode.ONSITE)
    experience_level = models.CharField(max_length=10, choices=ExperienceLevel.choices, default=ExperienceLevel.ENTRY)
    city = models.CharField(max_length=80, blank=True)
    province = models.CharField(max_length=20, choices=Province.choices, blank=True)
    salary_min = models.PositiveIntegerField(null=True, blank=True)
    salary_max = models.PositiveIntegerField(null=True, blank=True)
    salary_visible = models.BooleanField(default=True)
    openings = models.PositiveSmallIntegerField(default=1)
    closing_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT, db_index=True)
    published_at = models.DateTimeField(null=True, blank=True, db_index=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    is_hidden = models.BooleanField(default=False, help_text="Hidden by an administrator after moderation")
    hidden_reason = models.CharField(max_length=300, blank=True)
    view_count = models.PositiveIntegerField(default=0)

    objects = VacancyQuerySet.as_manager()

    class Meta:
        ordering = ["-published_at", "-created_at"]
        verbose_name_plural = "vacancies"
        constraints = [
            models.CheckConstraint(
                condition=Q(salary_min__isnull=True) | Q(salary_max__isnull=True) | Q(salary_min__lte=models.F("salary_max")),
                name="vacancy_salary_range_valid",
            )
        ]

    def __str__(self):
        return f"{self.title} at {self.employer}"

    @property
    def is_expired(self):
        return bool(self.closing_date and self.closing_date < timezone.localdate())

    @property
    def is_open_for_applications(self):
        return (
            self.status == self.Status.PUBLISHED
            and not self.is_expired
            and not self.is_hidden
            and self.employer.is_verified
        )

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(f"{self.title}-{self.employer.name}")[:130] or "job"
            slug, n = base, 2
            while Vacancy.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug, n = f"{base}-{n}", n + 1
            self.slug = slug
        super().save(*args, **kwargs)

    def publish_problems(self):
        """Fields a vacancy must have before it can be published (FR-02: complete vacancy information)."""
        problems = {}
        required = {
            "category": "Choose a category.",
            "description": "Add a job description.",
            "responsibilities": "List the main responsibilities.",
            "qualifications": "List the required qualifications.",
            "closing_date": "Set a closing date.",
        }
        for field, msg in required.items():
            if not getattr(self, field):
                problems[field] = msg
        if self.work_mode != self.WorkMode.REMOTE and not (self.city and self.province):
            problems["city"] = "Add a city and province for on-site or hybrid roles."
        if self.closing_date and self.closing_date <= timezone.localdate():
            problems["closing_date"] = "Closing date must be in the future."
        if self.pk and not self.skills.exists():
            problems["skills"] = "Add at least one required skill."
        if not self.employer.is_verified:
            problems["employer"] = "Your company profile must be verified by an administrator before publishing."
        return problems


class SavedJob(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="saved_jobs")
    vacancy = models.ForeignKey(Vacancy, on_delete=models.CASCADE, related_name="saved_by")
    saved_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-saved_at"]
        constraints = [models.UniqueConstraint(fields=["user", "vacancy"], name="saved_job_unique")]
