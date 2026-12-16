from rest_framework import serializers

from .models import Education, Experience, JobseekerProfile, Resume, Skill
from .models import CVBuilderDraft


class SkillListField(serializers.ListField):
    """Skills read and written as a list of names; unknown names are created."""

    child = serializers.CharField(max_length=60)

    def __init__(self, **kwargs):
        kwargs.setdefault("max_length", 30)
        super().__init__(**kwargs)

    def to_representation(self, value):
        return [s.name for s in value.all()]


class EducationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Education
        fields = ["id", "institution", "qualification", "field_of_study", "start_date", "end_date", "grade"]

    def validate(self, attrs):
        start = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start and end and end < start:
            raise serializers.ValidationError({"end_date": "End date cannot be before the start date."})
        return attrs


class ExperienceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Experience
        fields = ["id", "job_title", "company", "start_date", "end_date", "is_current", "description"]

    def validate(self, attrs):
        start = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end = attrs.get("end_date", getattr(self.instance, "end_date", None))
        current = attrs.get("is_current", getattr(self.instance, "is_current", False))
        if current:
            attrs["end_date"] = None
        elif not end:
            raise serializers.ValidationError({"end_date": "Add an end date or mark this as your current job."})
        elif start and end < start:
            raise serializers.ValidationError({"end_date": "End date cannot be before the start date."})
        return attrs


class ResumeSerializer(serializers.ModelSerializer):
    download_url = serializers.SerializerMethodField()

    class Meta:
        model = Resume
        fields = ["id", "file", "original_name", "size_bytes", "is_default", "uploaded_at", "download_url", "built_with_builder"]
        read_only_fields = ["original_name", "size_bytes", "is_default", "uploaded_at", "download_url", "built_with_builder"]
        extra_kwargs = {"file": {"write_only": True}}

    def get_download_url(self, obj):
        return f"/api/v1/resumes/{obj.pk}/download/"


class JobseekerProfileSerializer(serializers.ModelSerializer):
    skills = SkillListField(required=False)
    education = EducationSerializer(many=True, read_only=True)
    experience = ExperienceSerializer(many=True, read_only=True)
    resumes = ResumeSerializer(many=True, read_only=True)
    completeness = serializers.IntegerField(read_only=True)
    first_name = serializers.CharField(source="user.first_name", required=False, max_length=150)
    last_name = serializers.CharField(source="user.last_name", required=False, max_length=150)
    email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = JobseekerProfile
        fields = [
            "first_name", "last_name", "email", "headline", "summary", "phone", "city", "province",
            "expected_salary", "years_experience", "open_to_work", "skills", "education", "experience",
            "resumes", "completeness", "updated_at",
        ]

    def validate_phone(self, value):
        cleaned = value.replace(" ", "").replace("-", "")
        if cleaned and not (cleaned.lstrip("+").isdigit() and 7 <= len(cleaned.lstrip("+")) <= 15):
            raise serializers.ValidationError("Enter a valid phone number.")
        return value

    def update(self, instance, validated_data):
        user_data = validated_data.pop("user", {})
        skills = validated_data.pop("skills", None)
        for k, v in user_data.items():
            setattr(instance.user, k, v)
        if user_data:
            instance.user.save(update_fields=list(user_data.keys()))
        instance = super().update(instance, validated_data)
        if skills is not None:
            instance.skills.set([Skill.get_or_create_by_name(n) for n in skills if n.strip()])
        return instance


class CandidateProfileSerializer(serializers.ModelSerializer):
    """What a recruiter sees about an applicant (only for applications to their own vacancies)."""

    skills = SkillListField(read_only=True)
    education = EducationSerializer(many=True, read_only=True)
    experience = ExperienceSerializer(many=True, read_only=True)
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = JobseekerProfile
        fields = [
            "full_name", "email", "phone", "headline", "summary", "city", "province", "years_experience",
            "expected_salary", "skills", "education", "experience",
        ]


class _EntryField(serializers.Serializer):
    title = serializers.CharField(max_length=120)
    detail = serializers.CharField(max_length=400, allow_blank=True, required=False, default="")


class CVBuilderSerializer(serializers.ModelSerializer):
    projects = _EntryField(many=True, required=False)
    certifications = _EntryField(many=True, required=False)
    languages = _EntryField(many=True, required=False)
    links = _EntryField(many=True, required=False)

    class Meta:
        model = CVBuilderDraft
        fields = ["template", "accent", "projects", "certifications", "languages", "links", "references", "updated_at"]
        read_only_fields = ["updated_at"]

    def validate_accent(self, value):
        import re

        if not re.fullmatch(r"#[0-9A-Fa-f]{6}", value):
            raise serializers.ValidationError("Use a colour like #2563EB.")
        return value

    def validate(self, attrs):
        for key in ("projects", "certifications", "languages", "links"):
            if key in attrs and len(attrs[key]) > 12:
                raise serializers.ValidationError({key: ["Add at most 12 entries."]})
        return attrs
