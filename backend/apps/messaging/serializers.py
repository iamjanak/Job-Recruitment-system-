from rest_framework import serializers

from .models import Conversation, Message


class MessageSerializer(serializers.ModelSerializer):
    is_mine = serializers.SerializerMethodField()
    sender_name = serializers.CharField(source="sender.full_name", read_only=True)

    class Meta:
        model = Message
        fields = ["id", "body", "created_at", "read_at", "is_mine", "sender_name"]
        read_only_fields = ["created_at", "read_at"]

    def get_is_mine(self, obj):
        return obj.sender_id == self.context["request"].user.pk

    def validate_body(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Message cannot be empty.")
        return value


class ConversationSerializer(serializers.ModelSerializer):
    application_id = serializers.IntegerField(source="application.id")
    vacancy_title = serializers.CharField(source="application.vacancy.title")
    application_status = serializers.CharField(source="application.get_status_display")
    other_party = serializers.SerializerMethodField()
    last_message = serializers.SerializerMethodField()
    unread = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Conversation
        fields = ["id", "application_id", "vacancy_title", "application_status", "other_party", "last_message", "last_message_at", "unread"]

    def get_other_party(self, obj):
        user = self.context["request"].user
        app = obj.application
        if user.pk == app.applicant_id:
            emp = app.vacancy.employer
            return {"name": emp.name, "subtitle": f"Recruiter: {emp.owner.full_name}", "logo_url": f"/api/v1/employers/{emp.slug}/logo/" if emp.logo else None}
        return {"name": app.applicant.full_name, "subtitle": "Applicant", "logo_url": None}

    def get_last_message(self, obj):
        msg = obj.messages.order_by("-created_at", "-id").first()
        if not msg:
            return None
        return {"body": msg.body[:120], "created_at": msg.created_at, "is_mine": msg.sender_id == self.context["request"].user.pk}
