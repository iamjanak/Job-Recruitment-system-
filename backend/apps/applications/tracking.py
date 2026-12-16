"""Aggregate stage counts for one job, so an applicant can see how the field narrows (10 applied, 5 shortlisted...).

Only counts are shared. No other applicant's name, profile or status is ever exposed.
"""
from .lifecycle import Status
from .models import ApplicationStatusHistory

FORWARD = [Status.SUBMITTED, Status.UNDER_REVIEW, Status.SHORTLISTED, Status.INTERVIEW, Status.OFFERED, Status.HIRED]


def stage_funnel(application):
    vacancy_id = application.vacancy_id
    reached = {}
    rows = (
        ApplicationStatusHistory.objects.filter(application__vacancy_id=vacancy_id, to_status__in=FORWARD)
        .values_list("to_status", "application_id")
        .distinct()
    )
    for status, app_id in rows:
        reached.setdefault(status, set()).add(app_id)
    # Anyone at a later stage has passed the earlier ones, even if a step was skipped.
    passed = set()
    counts = {}
    for status in reversed(FORWARD):
        passed |= reached.get(status, set())
        counts[status] = len(passed)
    mine = set(application.history.values_list("to_status", flat=True))
    stages = []
    for status in FORWARD:
        stages.append({
            "status": status.value,
            "label": status.label,
            "count": counts[status],
            "you_reached": status in mine or (application.status in FORWARD and FORWARD.index(status) <= FORWARD.index(application.status)),
        })
    current = None
    if application.status in FORWARD and application.status != Status.SUBMITTED:
        current = {
            "status": application.status,
            "label": Status(application.status).label,
            "count": counts[application.status],
            "of": counts[Status.SUBMITTED],
        }
    return {"stages": stages, "total_applicants": counts[Status.SUBMITTED], "current": current}
