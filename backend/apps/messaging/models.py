from django.conf import settings
from django.db import models


class Conversation(models.Model):
    """One conversation per application: participants are always the applicant and the vacancy's recruiter."""

    application = models.OneToOneField("applications.Application", on_delete=models.CASCADE, related_name="conversation")
    created_at = models.DateTimeField(auto_now_add=True)
    last_message_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        ordering = ["-last_message_at", "-created_at"]

    @property
    def applicant(self):
        return self.application.applicant

    @property
    def recruiter(self):
        return self.application.vacancy.employer.owner

    def is_participant(self, user):
        return user.pk in (self.application.applicant_id, self.application.vacancy.employer.owner_id)


class Message(models.Model):
    conversation = models.ForeignKey(Conversation, on_delete=models.CASCADE, related_name="messages")
    sender = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    body = models.TextField(max_length=2000)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["created_at", "id"]
