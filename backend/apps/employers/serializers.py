from rest_framework import serializers

from .models import Employer


class EmployerSerializer(serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()
    is_verified = serializers.BooleanField(read_only=True)
    province_label = serializers.CharField(source="get_province_display", read_only=True)
    size_label = serializers.CharField(source="get_size_band_display", read_only=True)

    class Meta:
        model = Employer
        fields = [
            "id", "name", "slug", "logo", "logo_url", "description", "industry", "size_band", "size_label", "website",
            "city", "province", "province_label", "contact_email", "verification_status", "verification_note",
            "is_verified", "verified_at", "created_at",
        ]
        read_only_fields = ["slug", "verification_status", "verification_note", "verified_at", "created_at"]
        extra_kwargs = {"logo": {"write_only": True, "required": False}}

    def get_logo_url(self, obj):
        return f"/api/v1/employers/{obj.slug}/logo/" if obj.logo else None


class PublicEmployerSerializer(EmployerSerializer):
    open_jobs = serializers.IntegerField(read_only=True, default=0)

    class Meta(EmployerSerializer.Meta):
        fields = [
            "name", "slug", "logo_url", "description", "industry", "size_label", "website", "city", "province",
            "province_label", "is_verified", "open_jobs",
        ]


class EmployerBriefSerializer(serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()
    is_verified = serializers.BooleanField(read_only=True)

    class Meta:
        model = Employer
        fields = ["name", "slug", "logo_url", "is_verified", "industry", "city"]

    def get_logo_url(self, obj):
        return f"/api/v1/employers/{obj.slug}/logo/" if obj.logo else None
