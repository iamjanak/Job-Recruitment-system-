from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from .models import Interview


class InterviewSerializer(serializers.ModelSerializer):
    mode_label = serializers.CharField(source="get_mode_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    application_id = serializers.IntegerField(source="application.id", read_only=True)
    vacancy_title = serializers.CharField(source="application.vacancy.title", read_only=True)
    employer_name = serializers.CharField(source="application.vacancy.employer.name", read_only=True)
    candidate_name = serializers.CharField(source="application.applicant.full_name", read_only=True)
    ends_at = serializers.SerializerMethodField()
    can_join = serializers.SerializerMethodField()

    class Meta:
        model = Interview
        fields = [
            "id", "application_id", "vacancy_title", "employer_name", "candidate_name", "starts_at", "ends_at",
            "duration_minutes", "mode", "mode_label", "location", "notes", "status", "status_label",
            "call_started_at", "can_join", "created_at",
        ]
        read_only_fields = ["status", "call_started_at", "created_at"]

    def get_ends_at(self, obj):
        return obj.starts_at + timedelta(minutes=obj.duration_minutes)

    def get_can_join(self, obj):
        return can_join(obj)

    def validate_duration_minutes(self, value):
        if not 10 <= value <= 180:
            raise serializers.ValidationError("Choose between 10 and 180 minutes.")
        return value

    def validate_starts_at(self, value):
        if self.instance is None or self.instance.starts_at != value:
            if value < timezone.now() - timedelta(minutes=5):
                raise serializers.ValidationError("Choose a time in the future.")
        return value

    def validate(self, attrs):
        mode = attrs.get("mode", getattr(self.instance, "mode", Interview.Mode.VIDEO))
        location = attrs.get("location", getattr(self.instance, "location", ""))
        if mode == Interview.Mode.IN_PERSON and not location:
            raise serializers.ValidationError({"location": ["Add the address for an in-person interview."]})
        return attrs


JOIN_EARLY = timedelta(minutes=30)
JOIN_LATE = timedelta(minutes=60)


def can_join(interview, now=None):
    """Calls open 30 minutes before the start and stay open until an hour after the planned end."""
    now = now or timezone.now()
    if interview.status != Interview.Status.SCHEDULED or not interview.is_online:
        return False
    end = interview.starts_at + timedelta(minutes=interview.duration_minutes)
    return interview.starts_at - JOIN_EARLY <= now <= end + JOIN_LATE
