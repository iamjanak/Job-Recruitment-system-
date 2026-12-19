from django.utils import timezone
from rest_framework import serializers

from apps.employers.serializers import EmployerBriefSerializer, PublicEmployerSerializer
from apps.profiles.models import Skill
from apps.profiles.serializers import SkillListField

from .models import Category, Vacancy


class CategorySerializer(serializers.ModelSerializer):
    open_jobs = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Category
        fields = ["id", "name", "slug", "icon", "open_jobs"]
        read_only_fields = ["slug"]


def _lines(text):
    return [line.strip(" -•*\t") for line in (text or "").splitlines() if line.strip(" -•*\t")]


class VacancyCardSerializer(serializers.ModelSerializer):
    employer = EmployerBriefSerializer(read_only=True)
    category = serializers.CharField(source="category.name", default=None, read_only=True)
    employment_type_label = serializers.CharField(source="get_employment_type_display", read_only=True)
    work_mode_label = serializers.CharField(source="get_work_mode_display", read_only=True)
    experience_level_label = serializers.CharField(source="get_experience_level_display", read_only=True)
    province_label = serializers.CharField(source="get_province_display", read_only=True)
    salary_min = serializers.SerializerMethodField()
    salary_max = serializers.SerializerMethodField()
    is_saved = serializers.SerializerMethodField()
    skills = SkillListField(read_only=True)

    class Meta:
        model = Vacancy
        fields = [
            "id", "slug", "title", "summary", "employer", "category", "employment_type", "employment_type_label",
            "work_mode", "work_mode_label", "experience_level", "experience_level_label", "city", "province",
            "province_label", "salary_min", "salary_max", "salary_visible", "closing_date", "published_at",
            "is_saved", "skills",
        ]

    def get_salary_min(self, obj):
        return obj.salary_min if obj.salary_visible else None

    def get_salary_max(self, obj):
        return obj.salary_max if obj.salary_visible else None

    def get_is_saved(self, obj):
        saved = self.context.get("saved_ids")
        return obj.pk in saved if saved is not None else False

    def to_representation(self, obj):
        data = super().to_representation(obj)
        ctx = self.context.get("match_ctx")
        if ctx is not None:
            from .matching import score

            data["match"] = score(ctx, obj)
        return data


class VacancyDetailSerializer(VacancyCardSerializer):
    employer = PublicEmployerSerializer(read_only=True)
    responsibilities = serializers.SerializerMethodField()
    qualifications = serializers.SerializerMethodField()
    benefits = serializers.SerializerMethodField()
    my_application = serializers.SerializerMethodField()
    is_open_for_applications = serializers.BooleanField(read_only=True)

    class Meta(VacancyCardSerializer.Meta):
        fields = VacancyCardSerializer.Meta.fields + [
            "description", "responsibilities", "qualifications", "benefits", "openings", "updated_at",
            "my_application", "is_open_for_applications",
        ]

    def get_responsibilities(self, obj):
        return _lines(obj.responsibilities)

    def get_qualifications(self, obj):
        return _lines(obj.qualifications)

    def get_benefits(self, obj):
        return _lines(obj.benefits)

    def get_my_application(self, obj):
        user = self.context.get("request").user if self.context.get("request") else None
        if not user or not user.is_authenticated:
            return None
        app = obj.applications.filter(applicant=user).exclude(status="WITHDRAWN").first()
        if not app:
            return None
        return {"id": app.pk, "status": app.status, "status_label": app.get_status_display(), "submitted_at": app.submitted_at}


class RecruiterVacancySerializer(serializers.ModelSerializer):
    """Recruiter create/edit. Drafts may be incomplete; publishing checks completeness."""

    skills = SkillListField(required=False)
    category = serializers.SlugRelatedField(slug_field="slug", queryset=Category.objects.all(), required=False, allow_null=True)
    application_count = serializers.IntegerField(read_only=True, default=0)
    new_application_count = serializers.IntegerField(read_only=True, default=0)
    is_expired = serializers.BooleanField(read_only=True)
    publish_problems = serializers.SerializerMethodField()

    class Meta:
        model = Vacancy
        fields = [
            "id", "slug", "title", "summary", "description", "responsibilities", "qualifications", "benefits", "skills",
            "category", "employment_type", "work_mode", "experience_level", "city", "province", "salary_min",
            "salary_max", "salary_visible", "openings", "closing_date", "status", "published_at", "closed_at",
            "is_hidden", "hidden_reason", "view_count", "created_at", "updated_at", "application_count",
            "new_application_count", "is_expired", "publish_problems",
        ]
        read_only_fields = ["slug", "status", "published_at", "closed_at", "is_hidden", "hidden_reason", "view_count", "created_at", "updated_at"]

    def get_publish_problems(self, obj):
        return obj.publish_problems() if obj.status == Vacancy.Status.DRAFT else {}

    def validate_title(self, value):
        if len(value.strip()) < 4:
            raise serializers.ValidationError("Use a clear job title of at least 4 characters.")
        return value.strip()

    def validate_openings(self, value):
        if not 1 <= value <= 500:
            raise serializers.ValidationError("Openings must be between 1 and 500.")
        return value

    def validate_closing_date(self, value):
        if value and value <= timezone.localdate():
            raise serializers.ValidationError("Closing date must be in the future.")
        if value and (value - timezone.localdate()).days > 180:
            raise serializers.ValidationError("Closing date can be at most 180 days ahead, to keep listings current.")
        return value

    def validate(self, attrs):
        smin = attrs.get("salary_min", getattr(self.instance, "salary_min", None))
        smax = attrs.get("salary_max", getattr(self.instance, "salary_max", None))
        if smin is not None and smax is not None and smin > smax:
            raise serializers.ValidationError({"salary_max": "Maximum salary must be at least the minimum."})
        return attrs

    def _save_skills(self, vacancy, skills):
        if skills is not None:
            vacancy.skills.set([Skill.get_or_create_by_name(n) for n in skills if n.strip()])

    def create(self, validated_data):
        skills = validated_data.pop("skills", None)
        vacancy = super().create(validated_data)
        self._save_skills(vacancy, skills)
        return vacancy

    def update(self, instance, validated_data):
        skills = validated_data.pop("skills", None)
        vacancy = super().update(instance, validated_data)
        self._save_skills(vacancy, skills)
        return vacancy
