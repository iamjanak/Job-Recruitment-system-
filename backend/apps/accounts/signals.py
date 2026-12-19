from django.db.models.signals import post_save
from django.dispatch import receiver

from apps.notifications.models import Notification
from apps.notifications.services import notify_admins

from .models import User


@receiver(post_save, sender=User)
def notify_admins_about_new_account(sender, instance, created, **kwargs):
    if not created or instance.role == User.Role.ADMIN:
        return
    role_label = instance.get_role_display()
    notify_admins(
        Notification.Type.ADMIN_NEW_USER,
        "New account registered",
        f"{instance.full_name} ({instance.email}) registered as {role_label}.",
        "/admin/users",
    )
