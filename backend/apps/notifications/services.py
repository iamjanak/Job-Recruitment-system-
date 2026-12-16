"""In-app notifications are the primary channel. Email is sent too when an email backend is configured."""
import logging

from django.conf import settings
from django.core.mail import send_mail

from .models import Notification

log = logging.getLogger(__name__)

EMAIL_TYPES = {
    Notification.Type.STATUS_CHANGED,
    Notification.Type.EMPLOYER_VERIFIED,
    Notification.Type.EMPLOYER_REJECTED,
}


def notify(recipient, type_, title, body="", link="", email=False):
    n = Notification.objects.create(recipient=recipient, type=type_, title=title[:150], body=body[:400], link=link[:200])
    if email or type_ in EMAIL_TYPES:
        try:
            url = f"{settings.FRONTEND_URL}{link}" if link else settings.FRONTEND_URL
            send_mail(title, f"{body}\n\nOpen JobBridge: {url}", None, [recipient.email], fail_silently=True)
        except Exception:  # pragma: no cover - email must never break the request
            log.exception("notification email failed")
    return n


def notify_admins(type_, title, body="", link=""):
    """Tell every active administrator. Used for applications, company verification and reports."""
    from apps.accounts.models import User

    for admin in User.objects.filter(role=User.Role.ADMIN, is_active=True):
        notify(admin, type_, title, body, link)
