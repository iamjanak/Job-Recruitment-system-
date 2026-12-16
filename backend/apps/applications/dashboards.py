from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.jobs.models import SavedJob, Vacancy
from apps.jobs.serializers import VacancyCardSerializer
from apps.notifications.models import Notification
from apps.notifications.serializers import NotificationSerializer
from common.permissions import IsJobseeker, IsRecruiter

from .lifecycle import OPEN_STATUSES, Status
from .models import Application
from .serializers import CandidateRowSerializer, SeekerApplicationSerializer


class SeekerDashboardView(APIView):
    permission_classes = [IsJobseeker]

    def get(self, request):
        user = request.user
        apps = Application.objects.filter(applicant=user)
        counts = {row["status"]: row["n"] for row in apps.values("status").annotate(n=Count("id"))}
        profile = user.jobseeker_profile
        skill_ids = list(profile.skills.values_list("id", flat=True))
        applied_ids = apps.values_list("vacancy_id", flat=True)
        recommended = Vacancy.objects.public().exclude(pk__in=applied_ids)
        if skill_ids:
            recommended = recommended.annotate(match=Count("skills", filter=Q(skills__in=skill_ids))).filter(match__gt=0).order_by("-match", "-published_at")
        else:
            recommended = recommended.order_by("-published_at")
        from apps.jobs.matching import context_for_profile, score

        ctx = context_for_profile(profile)
        pool = list(recommended.select_related("employer", "category").prefetch_related("skills")[:60])
        if skill_ids or ctx.cv_text:
            pool.sort(key=lambda v: -score(ctx, v)["score"])
        recommended = pool[:6]
        saved_ids = set(SavedJob.objects.filter(user=user).values_list("vacancy_id", flat=True))
        recent_updates = Notification.objects.filter(recipient=user, type__in=[
            Notification.Type.STATUS_CHANGED, Notification.Type.VACANCY_CLOSED, Notification.Type.INTERVIEW_SCHEDULED,
            Notification.Type.INTERVIEW_UPDATED, Notification.Type.JOB_MATCH,
        ])[:5]
        return Response({
            "stats": {
                "total": sum(counts.values()),
                "active": sum(v for k, v in counts.items() if k in OPEN_STATUSES),
                "interviews": counts.get(Status.INTERVIEW, 0),
                "offers": counts.get(Status.OFFERED, 0) + counts.get(Status.HIRED, 0),
                "saved": len(saved_ids),
            },
            "by_status": [{"status": s.value, "label": s.label, "count": counts.get(s.value, 0)} for s in Status],
            "profile_completeness": profile.completeness,
            "recent_applications": SeekerApplicationSerializer(apps.select_related("vacancy__employer", "conversation").order_by("-last_status_at")[:5], many=True).data,
            "recent_updates": NotificationSerializer(recent_updates, many=True).data,
            "recommended_jobs": VacancyCardSerializer(recommended, many=True, context={"saved_ids": saved_ids, "match_ctx": ctx}).data,
        })


class RecruiterDashboardView(APIView):
    permission_classes = [IsRecruiter]

    def get(self, request):
        user = request.user
        employer = getattr(user, "employer", None)
        if employer is None:
            return Response({"has_employer": False})
        now = timezone.now()
        week_ago = now - timedelta(days=7)
        two_weeks_ago = now - timedelta(days=14)
        vacancies = Vacancy.objects.filter(employer=employer)
        apps = Application.objects.filter(vacancy__employer=employer).exclude(status=Status.WITHDRAWN)
        this_week = apps.filter(submitted_at__gte=week_ago).count()
        last_week = apps.filter(submitted_at__gte=two_weeks_ago, submitted_at__lt=week_ago).count()
        today = timezone.localdate()
        active_jobs = vacancies.filter(status=Vacancy.Status.PUBLISHED, closing_date__gte=today)
        # Candidates needing attention: unseen new applications, or open ones idle for 7+ days.
        attention = (
            apps.filter(status__in=OPEN_STATUSES)
            .filter(Q(seen_by_recruiter=False) | Q(last_status_at__lt=week_ago))
            .select_related("applicant__jobseeker_profile", "vacancy")
            .order_by("seen_by_recruiter", "last_status_at")[:8]
        )
        job_rows = (
            vacancies.exclude(status=Vacancy.Status.DRAFT)
            .annotate(
                application_count=Count("applications", filter=~Q(applications__status=Status.WITHDRAWN)),
                new_count=Count("applications", filter=Q(applications__seen_by_recruiter=False, applications__status=Status.SUBMITTED)),
            )
            .order_by("-published_at")[:6]
        )
        pipeline = {row["status"]: row["n"] for row in apps.values("status").annotate(n=Count("id"))}
        return Response({
            "has_employer": True,
            "employer": {"name": employer.name, "verification_status": employer.verification_status, "verification_note": employer.verification_note},
            "stats": {
                "active_jobs": active_jobs.count(),
                "drafts": vacancies.filter(status=Vacancy.Status.DRAFT).count(),
                "total_applicants": apps.count(),
                "applicants_this_week": this_week,
                "applicants_last_week": last_week,
                "in_interview": pipeline.get(Status.INTERVIEW, 0),
                "hired": pipeline.get(Status.HIRED, 0),
                "closing_soon": active_jobs.filter(closing_date__lte=today + timedelta(days=7)).count(),
            },
            "pipeline": [{"status": s.value, "label": s.label, "count": pipeline.get(s.value, 0)} for s in Status if s != Status.WITHDRAWN],
            "needs_attention": CandidateRowSerializer(attention, many=True).data,
            "jobs": [
                {"id": v.pk, "title": v.title, "slug": v.slug, "status": v.status, "closing_date": v.closing_date,
                 "application_count": v.application_count, "new_count": v.new_count, "is_expired": v.is_expired}
                for v in job_rows
            ],
        })
