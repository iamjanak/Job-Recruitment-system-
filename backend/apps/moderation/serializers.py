from rest_framework import serializers

from apps.applications.models import Application

from apps.accounts.models import User
from apps.employers.models import Employer
from apps.jobs.models import Vacancy

from .models import AuditLog, Report


class ReportCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Report
        fields = ["id", "target_type", "target_id", "reason", "details"]

    def validate(self, attrs):
        model = {
            Report.TargetType.VACANCY: Vacancy,
            Report.TargetType.EMPLOYER: Employer,
            Report.TargetType.USER: User,
        }.get(attrs["target_type"])
        if attrs["target_type"] == Report.TargetType.MESSAGE:
            from apps.messaging.models import Message
            from apps.messaging.views import conversations_for

            user = self.context["request"].user
            if not Message.objects.filter(pk=attrs["target_id"], conversation__in=conversations_for(user)).exists():
                raise serializers.ValidationError({"target_id": "Message not found."})
        elif not model.objects.filter(pk=attrs["target_id"]).exists():
            raise serializers.ValidationError({"target_id": "The reported item was not found."})
        user = self.context["request"].user
        if Report.objects.filter(reporter=user, target_type=attrs["target_type"], target_id=attrs["target_id"], status=Report.Status.OPEN).exists():
            raise serializers.ValidationError({"detail": "You have already reported this. Our team is reviewing it."})
        return attrs


class AdminReportSerializer(serializers.ModelSerializer):
    reporter_email = serializers.EmailField(source="reporter.email", read_only=True)
    reason_label = serializers.CharField(source="get_reason_display", read_only=True)
    target_summary = serializers.SerializerMethodField()
    resolved_by_email = serializers.EmailField(source="resolved_by.email", read_only=True, default=None)

    class Meta:
        model = Report
        fields = ["id", "target_type", "target_id", "target_summary", "reason", "reason_label", "details", "status", "resolution_note", "reporter_email", "resolved_by_email", "resolved_at", "created_at"]

    def get_target_summary(self, obj):
        if obj.target_type == Report.TargetType.VACANCY:
            v = Vacancy.objects.filter(pk=obj.target_id).select_related("employer").first()
            return {"label": f"{v.title} ({v.employer.name})", "hidden": v.is_hidden, "slug": v.slug} if v else None
        if obj.target_type == Report.TargetType.EMPLOYER:
            e = Employer.objects.filter(pk=obj.target_id).first()
            return {"label": e.name, "status": e.verification_status} if e else None
        if obj.target_type == Report.TargetType.USER:
            u = User.objects.filter(pk=obj.target_id).first()
            return {"label": u.email, "active": u.is_active} if u else None
        from apps.messaging.models import Message

        m = Message.objects.filter(pk=obj.target_id).select_related("sender").first()
        return {"label": f"Message from {m.sender.email}: {m.body[:140]}", "sender_id": m.sender_id} if m else None


class AdminUserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    employer_name = serializers.CharField(source="employer.name", read_only=True, default=None)

    class Meta:
        model = User
        fields = ["id", "email", "full_name", "role", "is_active", "date_joined", "last_login", "employer_name"]


class AdminEmployerSerializer(serializers.ModelSerializer):
    owner_email = serializers.EmailField(source="owner.email", read_only=True)
    owner_name = serializers.CharField(source="owner.full_name", read_only=True)
    job_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Employer
        fields = ["id", "name", "slug", "industry", "website", "city", "province", "contact_email", "description", "verification_status", "verification_note", "verified_at", "created_at", "owner_email", "owner_name", "job_count"]


class AdminVacancySerializer(serializers.ModelSerializer):
    employer_name = serializers.CharField(source="employer.name", read_only=True)
    application_count = serializers.IntegerField(read_only=True, default=0)
    open_reports = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Vacancy
        fields = ["id", "title", "slug", "employer_name", "status", "is_hidden", "hidden_reason", "published_at", "closing_date", "application_count", "open_reports"]


class AuditLogSerializer(serializers.ModelSerializer):
    actor_email = serializers.EmailField(source="actor.email", read_only=True, default=None)

    class Meta:
        model = AuditLog
        fields = ["id", "actor_email", "action", "target_type", "target_id", "target_label", "metadata", "ip_address", "created_at"]


class AdminApplicationSerializer(serializers.ModelSerializer):
    applicant_name = serializers.CharField(source="applicant.full_name", read_only=True)
    applicant_email = serializers.CharField(source="applicant.email", read_only=True)
    vacancy_title = serializers.CharField(source="vacancy.title", read_only=True)
    vacancy_slug = serializers.CharField(source="vacancy.slug", read_only=True)
    employer_name = serializers.CharField(source="vacancy.employer.name", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    history = serializers.SerializerMethodField()

    class Meta:
        model = Application
        fields = ["id", "applicant_name", "applicant_email", "vacancy_title", "vacancy_slug", "employer_name", "status", "status_label", "submitted_at", "last_status_at", "history"]

    def get_history(self, obj):
        if self.context.get("view") and self.context["view"].action == "retrieve":
            return [{"to_status": h.to_status, "label": h.get_to_status_display(), "changed_at": h.changed_at, "by": h.changed_by.full_name if h.changed_by else "System"} for h in obj.history.select_related("changed_by")]
        return None
