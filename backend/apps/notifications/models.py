from django.conf import settings
from django.db import models


class Notification(models.Model):
    class Type(models.TextChoices):
        APPLICATION_SUBMITTED = "APPLICATION_SUBMITTED", "Application submitted"
        NEW_APPLICANT = "NEW_APPLICANT", "New applicant"
        STATUS_CHANGED = "STATUS_CHANGED", "Application status changed"
        APPLICATION_WITHDRAWN = "APPLICATION_WITHDRAWN", "Application withdrawn"
        NEW_MESSAGE = "NEW_MESSAGE", "New message"
        EMPLOYER_VERIFIED = "EMPLOYER_VERIFIED", "Employer verified"
        EMPLOYER_REJECTED = "EMPLOYER_REJECTED", "Employer verification rejected"
        VACANCY_HIDDEN = "VACANCY_HIDDEN", "Vacancy hidden by moderator"
        VACANCY_CLOSED = "VACANCY_CLOSED", "Vacancy closed"
        JOB_MATCH = "JOB_MATCH", "New job matching your profile"
        INTERVIEW_SCHEDULED = "INTERVIEW_SCHEDULED", "Interview scheduled"
        INTERVIEW_UPDATED = "INTERVIEW_UPDATED", "Interview changed or cancelled"
        INTERVIEW_STARTING = "INTERVIEW_STARTING", "Interview call started"
        ADMIN_NEW_APPLICATION = "ADMIN_NEW_APPLICATION", "New application on the platform"
        ADMIN_EMPLOYER_PENDING = "ADMIN_EMPLOYER_PENDING", "Company waiting for verification"
        ADMIN_NEW_REPORT = "ADMIN_NEW_REPORT", "New report to review"
        ADMIN_NEW_USER = "ADMIN_NEW_USER", "New user registered"

    recipient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    type = models.CharField(max_length=40, choices=Type.choices)
    title = models.CharField(max_length=150)
    body = models.CharField(max_length=400, blank=True)
    link = models.CharField(max_length=200, blank=True, help_text="Frontend path to open")
    is_read = models.BooleanField(default=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
