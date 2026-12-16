"""Job alerts: when a job is published, tell jobseekers whose profile matches it well."""
from apps.notifications.models import Notification
from apps.notifications.services import notify
from apps.profiles.models import JobseekerProfile

from .matching import ALERT_THRESHOLD, context_for_profile, score

MAX_ALERTS = 500


def send_job_alerts(vacancy):
    skill_ids = list(vacancy.skills.values_list("pk", flat=True))
    if not skill_ids:
        return 0
    profiles = (
        JobseekerProfile.objects.filter(open_to_work=True, user__is_active=True, skills__in=skill_ids)
        .exclude(user__applications__vacancy=vacancy)
        .select_related("user")
        .prefetch_related("skills", "resumes")
        .distinct()[:MAX_ALERTS]
    )
    sent = 0
    for profile in profiles:
        result = score(context_for_profile(profile), vacancy)
        if result["score"] >= ALERT_THRESHOLD:
            notify(profile.user, Notification.Type.JOB_MATCH, f"New job for you: {vacancy.title}",
                   f"{vacancy.employer.name}. {result['label']} ({result['score']}%): {result['reasons'][0] if result['reasons'] else ''}",
                   f"/jobs/{vacancy.slug}")
            sent += 1
    return sent
