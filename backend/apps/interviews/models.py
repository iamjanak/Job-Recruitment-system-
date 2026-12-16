from django.conf import settings
from django.db import models

from apps.applications.models import Application
from common.models import TimeStampedModel


class Interview(TimeStampedModel):
    class Mode(models.TextChoices):
        VIDEO = "VIDEO", "Video call"
        AUDIO = "AUDIO", "Audio call"
        IN_PERSON = "IN_PERSON", "In person"

    class Status(models.TextChoices):
        SCHEDULED = "SCHEDULED", "Scheduled"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"

    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name="interviews")
    scheduled_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")
    starts_at = models.DateTimeField(db_index=True)
    duration_minutes = models.PositiveSmallIntegerField(default=30)
    mode = models.CharField(max_length=10, choices=Mode.choices, default=Mode.VIDEO)
    location = models.CharField(max_length=200, blank=True, help_text="Address for in-person interviews")
    notes = models.TextField(max_length=1000, blank=True, help_text="Shown to the candidate")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.SCHEDULED, db_index=True)
    call_started_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["starts_at"]

    def __str__(self):
        return f"Interview for {self.application}"

    @property
    def is_online(self):
        return self.mode in (self.Mode.VIDEO, self.Mode.AUDIO)

    def participant_ids(self):
        return {self.application.applicant_id, self.application.vacancy.employer.owner_id}


class InterviewSignal(models.Model):
    """WebRTC signalling messages (offer, answer, ICE candidates) relayed between the two participants."""

    interview = models.ForeignKey(Interview, on_delete=models.CASCADE, related_name="signals")
    sender = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    recipient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    kind = models.CharField(max_length=12)
    payload = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]
