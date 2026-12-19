from django.db.models import Count, Q
from django.http import Http404
from django.utils import timezone
from rest_framework import generics
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.applications.lifecycle import Status
from apps.notifications.models import Notification
from apps.notifications.services import notify

from .models import Conversation, Message
from .serializers import ConversationSerializer, MessageSerializer


def conversations_for(user):
    return Conversation.objects.filter(Q(application__applicant=user) | Q(application__vacancy__employer__owner=user)).select_related(
        "application__vacancy__employer__owner", "application__applicant"
    )


class ConversationListView(generics.ListAPIView):
    serializer_class = ConversationSerializer

    def get_queryset(self):
        user = self.request.user
        return (
            conversations_for(user)
            .annotate(unread=Count("messages", filter=Q(messages__pk__isnull=False, messages__read_at__isnull=True) & ~Q(messages__sender=user)))
            .order_by("-last_message_at", "-created_at")
        )


class ConversationMessagesView(APIView):
    """GET supports ?after=<message id> for polling. Only the two participants can read or send."""

    throttle_scope = "messages"

    def get_throttles(self):
        return super().get_throttles() if self.request.method == "POST" else []

    def _conversation(self, request, pk):
        conv = conversations_for(request.user).filter(pk=pk).first()
        if conv is None:
            raise Http404
        return conv

    def get(self, request, pk):
        conv = self._conversation(request, pk)
        qs = conv.messages.select_related("sender")
        after = request.query_params.get("after")
        if after and after.isdigit():
            qs = qs.filter(pk__gt=int(after))
        else:
            qs = qs.order_by("-created_at", "-id")[:100]
            qs = sorted(qs, key=lambda m: (m.created_at, m.pk))
        conv.messages.filter(read_at__isnull=True).exclude(sender=request.user).update(read_at=timezone.now())
        Notification.objects.filter(recipient=request.user, type=Notification.Type.NEW_MESSAGE, link=f"/messages/{conv.pk}", is_read=False).update(is_read=True)
        data = ConversationSerializer(conv, context={"request": request}).data
        return Response({"conversation": data, "messages": MessageSerializer(qs, many=True, context={"request": request}).data})

    def post(self, request, pk):
        conv = self._conversation(request, pk)
        app = conv.application
        if app.status == Status.WITHDRAWN:
            return Response({"detail": "This application was withdrawn, so the conversation is closed.", "errors": {}}, status=400)
        serializer = MessageSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        msg = serializer.save(conversation=conv, sender=request.user)
        conv.last_message_at = msg.created_at
        conv.save(update_fields=["last_message_at"])
        recipient = app.vacancy.employer.owner if request.user.pk == app.applicant_id else app.applicant
        # Collapse message notifications: one unread notification per conversation.
        existing = Notification.objects.filter(recipient=recipient, type=Notification.Type.NEW_MESSAGE, link=f"/messages/{conv.pk}", is_read=False).first()
        if existing:
            existing.body = msg.body[:200]
            existing.created_at = timezone.now()
            existing.save(update_fields=["body", "created_at"])
        else:
            notify(recipient, Notification.Type.NEW_MESSAGE, f"New message from {request.user.full_name}", msg.body[:200], f"/messages/{conv.pk}")
        return Response(MessageSerializer(msg, context={"request": request}).data, status=201)


class ConversationForApplicationView(APIView):
    def get(self, request, application_id):
        conv = conversations_for(request.user).filter(application_id=application_id).first()
        if conv is None:
            raise Http404
        return Response({"id": conv.pk})
