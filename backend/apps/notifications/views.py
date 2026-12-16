from rest_framework import generics
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Notification
from .serializers import NotificationSerializer


class NotificationListView(generics.ListAPIView):
    serializer_class = NotificationSerializer

    def get_queryset(self):
        qs = Notification.objects.filter(recipient=self.request.user)
        if self.request.query_params.get("unread") == "1":
            qs = qs.filter(is_read=False)
        return qs


class UnreadCountView(APIView):
    def get(self, request):
        from .realtime import unread_counts

        return Response(unread_counts(request.user))


class StreamTicketView(APIView):
    """A 60-second ticket for opening the live event stream (EventSource cannot send headers)."""

    def post(self, request):
        from .realtime import make_ticket

        return Response({"ticket": make_ticket(request.user), "expires_in": 60})


def stream_view(request):
    """Plain Django view: DRF content negotiation would refuse the text/event-stream Accept header."""
    from django.http import JsonResponse, StreamingHttpResponse

    from .realtime import event_stream, user_from_ticket

    if request.method != "GET":
        return JsonResponse({"detail": "Method not allowed.", "errors": {}}, status=405)
    user = user_from_ticket(request.GET.get("ticket", ""))
    if user is None:
        return JsonResponse({"detail": "Stream ticket is missing or expired.", "errors": {}}, status=401)
    response = StreamingHttpResponse(event_stream(user), content_type="text/event-stream")
    response["Cache-Control"] = "no-cache"
    response["X-Accel-Buffering"] = "no"
    return response


class MarkReadView(APIView):
    def post(self, request, pk):
        updated = Notification.objects.filter(recipient=request.user, pk=pk).update(is_read=True)
        if not updated:
            return Response({"detail": "Not found.", "errors": {}}, status=404)
        return Response({"ok": True})


class MarkAllReadView(APIView):
    def post(self, request):
        n = Notification.objects.filter(recipient=request.user, is_read=False).update(is_read=True)
        return Response({"marked": n})
