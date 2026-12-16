from rest_framework import serializers

from apps.employers.serializers import EmployerBriefSerializer
from apps.profiles.models import Resume
from apps.profiles.serializers import CandidateProfileSerializer

from .lifecycle import RECRUITER_TRANSITIONS, Status
from .models import Application, ApplicationStatusHistory


class ApplySerializer(serializers.Serializer):
    resume_id = serializers.IntegerField(required=False, allow_null=True)
    cover_letter = serializers.CharField(required=False, allow_blank=True, max_length=3000)

    def validate_resume_id(self, value):
        if value is None:
            return None
        user = self.context["request"].user
        resume = Resume.objects.filter(pk=value, profile__user=user).first()
        if resume is None:
            raise serializers.ValidationError("Choose one of your own CVs.")
        return resume


class HistorySerializer(serializers.ModelSerializer):
    to_status_label = serializers.CharField(source="get_to_status_display", read_only=True)
    changed_by_name = serializers.SerializerMethodField()

    class Meta:
        model = ApplicationStatusHistory
        fields = ["id", "from_status", "to_status", "to_status_label", "note", "visible_to_applicant", "changed_at", "changed_by_name"]

    def get_changed_by_name(self, obj):
        if obj.changed_by is None:
            return "System"
        if obj.changed_by_id == obj.application.applicant_id:
            return "You" if self.context.get("viewer_is_applicant") else obj.changed_by.full_name
        return obj.application.vacancy.employer.name if self.context.get("viewer_is_applicant") else obj.changed_by.full_name


class VacancyBriefSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    slug = serializers.CharField()
    title = serializers.CharField()
    status = serializers.CharField()
    closing_date = serializers.DateField()
    employer = EmployerBriefSerializer()
    city = serializers.CharField()
    employment_type_label = serializers.CharField(source="get_employment_type_display")


class SeekerApplicationSerializer(serializers.ModelSerializer):
    vacancy = VacancyBriefSerializer(read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    conversation_id = serializers.IntegerField(source="conversation.id", read_only=True, default=None)
    unread_messages = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Application
        fields = ["id", "vacancy", "status", "status_label", "submitted_at", "last_status_at", "resume_name", "conversation_id", "unread_messages"]


class SeekerApplicationDetailSerializer(SeekerApplicationSerializer):
    timeline = serializers.SerializerMethodField()
    can_withdraw = serializers.SerializerMethodField()
    progress = serializers.SerializerMethodField()
    match = serializers.SerializerMethodField()

    class Meta(SeekerApplicationSerializer.Meta):
        fields = SeekerApplicationSerializer.Meta.fields + ["cover_letter", "timeline", "can_withdraw", "progress", "match"]

    def get_progress(self, obj):
        from .tracking import stage_funnel

        return stage_funnel(obj)

    def get_match(self, obj):
        return application_match(obj)

    def get_timeline(self, obj):
        items = obj.history.filter(visible_to_applicant=True).select_related("changed_by", "application__vacancy__employer")
        return HistorySerializer(items, many=True, context={"viewer_is_applicant": True}).data

    def get_can_withdraw(self, obj):
        from .lifecycle import applicant_can_withdraw

        return applicant_can_withdraw(obj.status)


class CandidateRowSerializer(serializers.ModelSerializer):
    """Compact candidate card for recruiter lists and the pipeline board."""

    status_label = serializers.CharField(source="get_status_display", read_only=True)
    applicant_name = serializers.CharField(source="applicant.full_name", read_only=True)
    headline = serializers.CharField(source="applicant.jobseeker_profile.headline", read_only=True, default="")
    city = serializers.CharField(source="applicant.jobseeker_profile.city", read_only=True, default="")
    years_experience = serializers.IntegerField(source="applicant.jobseeker_profile.years_experience", read_only=True, default=0)
    vacancy_id = serializers.IntegerField(source="vacancy.id", read_only=True)
    vacancy_title = serializers.CharField(source="vacancy.title", read_only=True)
    allowed_moves = serializers.SerializerMethodField()
    match = serializers.SerializerMethodField()

    class Meta:
        model = Application
        fields = [
            "id", "applicant_name", "headline", "city", "years_experience", "vacancy_id", "vacancy_title", "status",
            "status_label", "submitted_at", "last_status_at", "seen_by_recruiter", "allowed_moves", "match",
        ]

    def get_allowed_moves(self, obj):
        return [{"value": s.value, "label": s.label} for s in Status if s in RECRUITER_TRANSITIONS.get(obj.status, set())]

    def get_match(self, obj):
        return application_match(obj)


def application_match(app):
    """Match between the CV that was actually sent and the job. Guidance for the recruiter, never a decision."""
    from apps.jobs.matching import context_for_profile, score

    cache = getattr(app, "_match_cache", None)
    if cache is None:
        profile = getattr(app.applicant, "jobseeker_profile", None)
        cache = score(context_for_profile(profile, resume=app.resume), app.vacancy)
        app._match_cache = cache
    return cache


class RecruiterApplicationDetailSerializer(CandidateRowSerializer):
    candidate = CandidateProfileSerializer(source="applicant.jobseeker_profile", read_only=True)
    resume = serializers.SerializerMethodField()
    history = serializers.SerializerMethodField()
    conversation_id = serializers.IntegerField(source="conversation.id", read_only=True, default=None)

    class Meta(CandidateRowSerializer.Meta):
        fields = CandidateRowSerializer.Meta.fields + ["cover_letter", "recruiter_notes", "candidate", "resume", "history", "conversation_id"]
        read_only_fields = [f for f in CandidateRowSerializer.Meta.fields + ["cover_letter", "candidate", "resume", "history", "conversation_id"]]

    def get_resume(self, obj):
        if not obj.resume_id:
            return {"name": obj.resume_name or None, "download_url": None}
        return {"name": obj.resume.original_name, "download_url": f"/api/v1/resumes/{obj.resume_id}/download/"}

    def get_history(self, obj):
        items = obj.history.select_related("changed_by", "application__vacancy__employer")
        return HistorySerializer(items, many=True, context={"viewer_is_applicant": False}).data


class StatusChangeSerializer(serializers.Serializer):
    to_status = serializers.ChoiceField(choices=[s for s in Status if s != Status.WITHDRAWN and s != Status.SUBMITTED])
    note = serializers.CharField(required=False, allow_blank=True, max_length=1000)
    visible_to_applicant = serializers.BooleanField(default=True)


class BulkStatusSerializer(StatusChangeSerializer):
    application_ids = serializers.ListField(child=serializers.IntegerField(), min_length=1, max_length=100)
