"""The single source of truth for application status transitions."""
from django.db import models


class Status(models.TextChoices):
    SUBMITTED = "SUBMITTED", "Submitted"
    UNDER_REVIEW = "UNDER_REVIEW", "Under review"
    SHORTLISTED = "SHORTLISTED", "Shortlisted"
    INTERVIEW = "INTERVIEW", "Interview"
    OFFERED = "OFFERED", "Offered"
    HIRED = "HIRED", "Hired"
    REJECTED = "REJECTED", "Rejected"
    WITHDRAWN = "WITHDRAWN", "Withdrawn"


FINAL_STATUSES = {Status.HIRED, Status.REJECTED, Status.WITHDRAWN}
OPEN_STATUSES = {s for s in Status if s not in FINAL_STATUSES}

# Transitions a recruiter may make. Moving backwards one step is allowed to correct mistakes.
RECRUITER_TRANSITIONS = {
    Status.SUBMITTED: {Status.UNDER_REVIEW, Status.SHORTLISTED, Status.REJECTED},
    Status.UNDER_REVIEW: {Status.SHORTLISTED, Status.REJECTED},
    Status.SHORTLISTED: {Status.UNDER_REVIEW, Status.INTERVIEW, Status.REJECTED},
    Status.INTERVIEW: {Status.SHORTLISTED, Status.OFFERED, Status.REJECTED},
    Status.OFFERED: {Status.INTERVIEW, Status.HIRED, Status.REJECTED},
    Status.HIRED: set(),
    Status.REJECTED: set(),
    Status.WITHDRAWN: set(),
}


def recruiter_can_move(from_status, to_status):
    return to_status in RECRUITER_TRANSITIONS.get(from_status, set())


def applicant_can_withdraw(status):
    return status in OPEN_STATUSES
