from django.db import transaction
from django.utils import timezone

from apps.messaging.models import Conversation
from apps.moderation.services import audit
from apps.notifications.models import Notification
from apps.notifications.services import notify, notify_admins

from .lifecycle import Status, recruiter_can_move
from .models import Application, ApplicationStatusHistory

APPLICANT_MESSAGES = {
    Status.UNDER_REVIEW: "Your application is being reviewed by the employer.",
    Status.SHORTLISTED: "Good news: you have been shortlisted.",
    Status.INTERVIEW: "You have been invited to an interview. Check your messages for details.",
    Status.OFFERED: "Congratulations, you have received an offer.",
    Status.HIRED: "You have been marked as hired. Congratulations!",
    Status.REJECTED: "The employer has decided not to move forward with your application.",
}


class TransitionError(Exception):
    pass


@transaction.atomic
def submit_application(applicant, vacancy, resume, cover_letter, request=None):
    app = Application.objects.create(
        vacancy=vacancy, applicant=applicant, resume=resume, resume_name=resume.original_name if resume else "",
        cover_letter=cover_letter,
    )
    ApplicationStatusHistory.objects.create(application=app, from_status="", to_status=Status.SUBMITTED, changed_by=applicant, note="Application submitted.")
    Conversation.objects.create(application=app)
    notify(applicant, Notification.Type.APPLICATION_SUBMITTED, f"Application sent: {vacancy.title}",
           f"Your application to {vacancy.employer.name} was received.", f"/applications/{app.pk}")
    notify(vacancy.employer.owner, Notification.Type.NEW_APPLICANT, f"New applicant for {vacancy.title}",
           f"{applicant.full_name} applied.", f"/recruiter/applications/{app.pk}")
    notify_admins(Notification.Type.ADMIN_NEW_APPLICATION, f"New application: {vacancy.title}",
                  f"{applicant.full_name} applied to {vacancy.employer.name}.", f"/admin/applications?highlight={app.pk}")
    audit(applicant, "application.submitted", app, {"vacancy": vacancy.pk}, request)
    return app


@transaction.atomic
def change_status(application, to_status, actor, note="", visible_to_applicant=True, request=None):
    application = Application.objects.select_for_update().get(pk=application.pk)
    from_status = application.status
    if not recruiter_can_move(from_status, to_status):
        raise TransitionError(f"Cannot move an application from {Status(from_status).label} to {Status(to_status).label}.")
    application.status = to_status
    application.last_status_at = timezone.now()
    application.seen_by_recruiter = True
    application.save(update_fields=["status", "last_status_at", "seen_by_recruiter", "updated_at"])
    ApplicationStatusHistory.objects.create(
        application=application, from_status=from_status, to_status=to_status, note=note,
        visible_to_applicant=visible_to_applicant, changed_by=actor,
    )
    if visible_to_applicant:
        body = APPLICANT_MESSAGES.get(to_status, "")
        if to_status in (Status.SHORTLISTED, Status.INTERVIEW, Status.OFFERED):
            from .tracking import stage_funnel

            current = stage_funnel(application)["current"]
            if current and current["of"] > 1:
                if current["count"] > 1:
                    body = f"{body} You are one of {current['count']} candidates at this stage, out of {current['of']} applicants."
                else:
                    body = f"{body} You are the first candidate to reach this stage, out of {current['of']} applicants."
        if note:
            body = f"{body} Note from the employer: {note}"
        notify(application.applicant, Notification.Type.STATUS_CHANGED,
               f"{application.vacancy.title}: {Status(to_status).label}", body, f"/applications/{application.pk}")
    audit(actor, "application.status_changed", application, {"from": from_status, "to": to_status}, request)
    return application


@transaction.atomic
def withdraw(application, actor, reason="", request=None):
    from .lifecycle import applicant_can_withdraw

    application = Application.objects.select_for_update().get(pk=application.pk)
    if not applicant_can_withdraw(application.status):
        raise TransitionError("This application can no longer be withdrawn.")
    from_status = application.status
    application.status = Status.WITHDRAWN
    application.last_status_at = timezone.now()
    application.save(update_fields=["status", "last_status_at", "updated_at"])
    ApplicationStatusHistory.objects.create(application=application, from_status=from_status, to_status=Status.WITHDRAWN, note=reason, changed_by=actor)
    notify(application.vacancy.employer.owner, Notification.Type.APPLICATION_WITHDRAWN,
           f"{actor.full_name} withdrew from {application.vacancy.title}", reason, f"/recruiter/applications/{application.pk}")
    audit(actor, "application.withdrawn", application, {"from": from_status}, request)
    return application
