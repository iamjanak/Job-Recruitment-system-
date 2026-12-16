def _client_ip(request):
    if request is None:
        return None
    return request.META.get("REMOTE_ADDR")


def audit(actor, action, target=None, metadata=None, request=None):
    from .models import AuditLog

    AuditLog.objects.create(
        actor=actor if getattr(actor, "pk", None) else None,
        action=action,
        target_type=target.__class__.__name__ if target is not None else "",
        target_id=str(getattr(target, "pk", "")) if target is not None else "",
        target_label=str(target)[:200] if target is not None else "",
        metadata=metadata or {},
        ip_address=_client_ip(request),
    )
