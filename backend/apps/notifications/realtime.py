"""Live updates over Server-Sent Events (SSE).

The browser opens one long-lived GET request and the server writes events down it as soon as a
notification, message or count changes, so nothing waits for the next poll. SSE was chosen over
WebSockets because it runs on plain Django without Redis or an ASGI server, which keeps local setup
simple. Each stream checks the database every REALTIME_POLL_SECONDS (1.5s by default) and ends after
REALTIME_STREAM_SECONDS; the browser then reconnects with a fresh ticket.

EventSource cannot send an Authorization header, so the client first asks for a short-lived signed
ticket (valid 60 seconds, bound to one user) and passes it in the URL.
"""
import json
import time

from django.conf import settings
from django.core import signing
from django.db.models import Max, Q

from apps.messaging.models import Message

from .models import Notification
from .serializers import NotificationSerializer
from .services import notifications_for

TICKET_SALT = "jobbridge.stream"
TICKET_MAX_AGE = 60


def make_ticket(user):
    return signing.dumps({"u": user.pk}, salt=TICKET_SALT)


def user_from_ticket(ticket):
    from apps.accounts.models import User

    try:
        data = signing.loads(ticket, salt=TICKET_SALT, max_age=TICKET_MAX_AGE)
    except signing.BadSignature:
        return None
    return User.objects.filter(pk=data.get("u"), is_active=True).first()


def unread_counts(user):
    from apps.messaging.views import conversations_for

    notes = notifications_for(user).filter(is_read=False).count()
    msgs = (
        conversations_for(user)
        .filter(Q(messages__pk__isnull=False, messages__read_at__isnull=True) & ~Q(messages__sender=user))
        .values("pk").distinct().count()
    )
    return {"notifications": notes, "conversations": msgs}


def _incoming_messages(user):
    return Message.objects.filter(
        Q(conversation__application__applicant=user) | Q(conversation__application__vacancy__employer__owner=user)
    ).exclude(sender=user)


def sse(event, data, event_id=None):
    out = f"event: {event}\n"
    if event_id is not None:
        out += f"id: {event_id}\n"
    return out + f"data: {json.dumps(data, default=str)}\n\n"


def event_stream(user, max_seconds=None, poll=None):
    max_seconds = settings.REALTIME_STREAM_SECONDS if max_seconds is None else max_seconds
    poll = settings.REALTIME_POLL_SECONDS if poll is None else poll
    last_note = notifications_for(user).aggregate(m=Max("pk"))["m"] or 0
    last_msg = _incoming_messages(user).aggregate(m=Max("pk"))["m"] or 0
    last_counts = None
    started = time.monotonic()
    yield "retry: 3000\n\n"
    yield sse("ready", {"user": user.pk})
    while True:
        for n in notifications_for(user).filter(pk__gt=last_note).order_by("pk")[:20]:
            last_note = n.pk
            yield sse("notification", NotificationSerializer(n).data, n.pk)
        newest = list(_incoming_messages(user).filter(pk__gt=last_msg).order_by("pk").values("pk", "conversation_id")[:50])
        if newest:
            last_msg = newest[-1]["pk"]
            for conv in sorted({m["conversation_id"] for m in newest}):
                yield sse("message", {"conversation_id": conv})
        counts = unread_counts(user)
        if counts != last_counts:
            last_counts = counts
            yield sse("counts", counts)
        if time.monotonic() - started >= max_seconds:
            yield sse("bye", {"reconnect": True})
            return
        yield ": keep-alive\n\n"
        time.sleep(poll)
