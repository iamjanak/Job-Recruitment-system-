from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.jobs.models import Vacancy
from apps.profiles.models import Resume
from common.models import TimeStampedModel

from .lifecycle import Status


class Application(TimeStampedModel):
    Status = Status

    vacancy = models.ForeignKey(Vacancy, on_delete=models.CASCADE, related_name="applications")
    applicant = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="applications")
    resume = models.ForeignKey(Resume, on_delete=models.SET_NULL, null=True, blank=True, related_name="applications")
    resume_name = models.CharField(max_length=200, blank=True)
    cover_letter = models.TextField(max_length=3000, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.SUBMITTED, db_index=True)
    submitted_at = models.DateTimeField(auto_now_add=True)
    last_status_at = models.DateTimeField(auto_now_add=True)
    recruiter_notes = models.TextField(max_length=3000, blank=True, help_text="Private to the recruiter")
    seen_by_recruiter = models.BooleanField(default=False)

    class Meta:
        ordering = ["-submitted_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["vacancy", "applicant"],
                condition=~Q(status="WITHDRAWN"),
                name="one_active_application_per_vacancy",
            )
        ]

    def __str__(self):
        return f"{self.applicant} -> {self.vacancy}"


class ApplicationStatusHistory(models.Model):
    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name="history")
    from_status = models.CharField(max_length=20, choices=Status.choices, blank=True)
    to_status = models.CharField(max_length=20, choices=Status.choices)
    note = models.TextField(max_length=1000, blank=True)
    visible_to_applicant = models.BooleanField(default=True)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")
    changed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["changed_at", "id"]
        verbose_name_plural = "application status history"
