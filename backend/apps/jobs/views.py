from django.db.models import Count, F, Q
from django.http import Http404
from django.utils import timezone
from rest_framework import generics, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.applications.lifecycle import OPEN_STATUSES, Status
from apps.moderation.services import audit
from apps.notifications.models import Notification
from apps.notifications.services import notify
from common.permissions import IsJobseeker, IsRecruiter

from .filters import VacancyFilter
from .models import Category, SavedJob, Vacancy
from .serializers import CategorySerializer, RecruiterVacancySerializer, VacancyCardSerializer, VacancyDetailSerializer


def _match_ctx(request):
    """Jobseekers see how each job matches their profile; nobody else gets a score."""
    if request.user.is_authenticated and request.user.role == User.Role.JOBSEEKER:
        from apps.profiles.models import JobseekerProfile

        from .matching import context_for_profile

        profile = JobseekerProfile.objects.filter(user=request.user).prefetch_related("skills", "resumes").first()
        return context_for_profile(profile)
    return None


def _saved_ids(request):
    if request.user.is_authenticated and request.user.role == User.Role.JOBSEEKER:
        return set(SavedJob.objects.filter(user=request.user).values_list("vacancy_id", flat=True))
    return set()


class CategoryListView(generics.ListAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = CategorySerializer
    pagination_class = None

    def get_queryset(self):
        today = timezone.localdate()
        public = Q(
            vacancies__status="PUBLISHED", vacancies__closing_date__gte=today, vacancies__is_hidden=False,
            vacancies__employer__verification_status="VERIFIED",
        )
        return Category.objects.annotate(open_jobs=Count("vacancies", filter=public))


class PublicJobListView(generics.ListAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = VacancyCardSerializer
    filterset_class = VacancyFilter

    def get_queryset(self):
        return Vacancy.objects.public().select_related("employer", "category").prefetch_related("skills").order_by("-published_at")

    def get_serializer_context(self):
        if not hasattr(self, "_ctx_cache"):
            self._ctx_cache = {"saved_ids": _saved_ids(self.request), "match_ctx": _match_ctx(self.request)}
        return {**super().get_serializer_context(), **self._ctx_cache}

    def list(self, request, *args, **kwargs):
        # "Best match" ordering is only for jobseekers, and is computed from the same explainable score.
        if request.query_params.get("ordering") == "match":
            ctx = self.get_serializer_context()["match_ctx"]
            params = request.query_params.copy()
            params.pop("ordering")
            qs = VacancyFilter(data=params, queryset=self.get_queryset(), request=request).qs
            if ctx is not None:
                from .matching import score

                rows = list(qs[:500])
                rows.sort(key=lambda v: -score(ctx, v)["score"])
                qs = rows
            page = self.paginate_queryset(qs)
            return self.get_paginated_response(self.get_serializer(page, many=True).data)
        return super().list(request, *args, **kwargs)


class PublicStatsView(APIView):
    """Live counts for the landing page. Real numbers from the database, nothing estimated."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request):
        from apps.employers.models import Employer

        live = Vacancy.objects.public()
        return Response({
            "live_jobs": live.count(),
            "verified_employers": Employer.objects.filter(verification_status=Employer.Verification.VERIFIED).count(),
            "cities": live.exclude(city="").values("city").distinct().count(),
            "categories": live.exclude(category=None).values("category").distinct().count(),
        })


class RecommendedJobsView(APIView):
    """Open jobs that best match the jobseeker's skills, CV and preferences, with the reasons for each."""

    permission_classes = [IsJobseeker]

    def get(self, request):
        from .matching import score

        ctx = _match_ctx(request)
        if not ctx.skills and not ctx.cv_text:
            return Response({"results": [], "needs_profile": True})
        applied = request.user.applications.exclude(status="WITHDRAWN").values_list("vacancy_id", flat=True)
        jobs = list(Vacancy.objects.public().exclude(pk__in=applied).select_related("employer", "category").prefetch_related("skills").order_by("-published_at")[:300])
        scored = sorted(((score(ctx, j)["score"], j) for j in jobs), key=lambda t: (-t[0], -t[1].published_at.timestamp()))
        top = [j for s, j in scored if s >= 40][:10]
        data = VacancyCardSerializer(top, many=True, context={"request": request, "saved_ids": _saved_ids(request), "match_ctx": ctx}).data
        return Response({"results": data, "needs_profile": False})


class PublicJobDetailView(generics.RetrieveAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = VacancyDetailSerializer
    lookup_field = "slug"

    def get_queryset(self):
        return Vacancy.objects.public().select_related("employer", "category").prefetch_related("skills")

    def get_object(self):
        slug = self.kwargs["slug"]
        obj = self.get_queryset().filter(slug=slug).first()
        if obj is None:
            # A jobseeker who applied can still read a job after it closes (transparency of their own history).
            user = self.request.user
            if user.is_authenticated:
                obj = Vacancy.objects.filter(slug=slug, applications__applicant=user).first()
            if obj is None and user.is_authenticated and user.role == User.Role.RECRUITER:
                obj = Vacancy.objects.filter(slug=slug, employer__owner=user).first()
            if obj is None:
                raise Http404
        Vacancy.objects.filter(pk=obj.pk).update(view_count=F("view_count") + 1)
        return obj

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "saved_ids": _saved_ids(self.request), "match_ctx": _match_ctx(self.request)}


class SaveJobView(APIView):
    permission_classes = [IsJobseeker]

    def post(self, request, slug):
        vacancy = Vacancy.objects.public().filter(slug=slug).first()
        if vacancy is None:
            raise Http404
        SavedJob.objects.get_or_create(user=request.user, vacancy=vacancy)
        return Response({"saved": True})

    def delete(self, request, slug):
        SavedJob.objects.filter(user=request.user, vacancy__slug=slug).delete()
        return Response({"saved": False})


class SavedJobListView(generics.ListAPIView):
    permission_classes = [IsJobseeker]
    serializer_class = VacancyCardSerializer

    def get_queryset(self):
        return Vacancy.objects.filter(saved_by__user=self.request.user).select_related("employer", "category").prefetch_related("skills").order_by("-saved_by__saved_at")

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "saved_ids": _saved_ids(self.request)}


class RecruiterVacancyViewSet(viewsets.ModelViewSet):
    """Recruiters only ever see and touch vacancies of their own employer."""

    permission_classes = [IsRecruiter]
    serializer_class = RecruiterVacancySerializer
    filterset_fields = ["status"]

    def get_queryset(self):
        return (
            Vacancy.objects.filter(employer__owner=self.request.user)
            .select_related("employer", "category")
            .prefetch_related("skills")
            .annotate(
                application_count=Count("applications", filter=~Q(applications__status=Status.WITHDRAWN), distinct=True),
                new_application_count=Count("applications", filter=Q(applications__seen_by_recruiter=False, applications__status=Status.SUBMITTED), distinct=True),
            )
            .order_by("-created_at")
        )

    def _employer(self):
        employer = getattr(self.request.user, "employer", None)
        if employer is None:
            from rest_framework.exceptions import ValidationError

            raise ValidationError({"detail": "Create your company profile before posting jobs."})
        return employer

    def perform_create(self, serializer):
        serializer.save(employer=self._employer(), created_by=self.request.user)

    def destroy(self, request, *args, **kwargs):
        vacancy = self.get_object()
        if vacancy.status != Vacancy.Status.DRAFT or vacancy.applications.exists():
            return Response({"detail": "Only drafts without applications can be deleted. Close the job instead.", "errors": {}}, status=400)
        vacancy.delete()
        return Response(status=204)

    @action(detail=True, methods=["post"])
    def publish(self, request, pk=None):
        vacancy = self.get_object()
        if vacancy.status == Vacancy.Status.PUBLISHED:
            return Response({"detail": "This job is already published.", "errors": {}}, status=400)
        problems = vacancy.publish_problems()
        if problems:
            return Response({"detail": "Complete the job details before publishing.", "errors": {k: [v] for k, v in problems.items()}}, status=400)
        vacancy.status = Vacancy.Status.PUBLISHED
        vacancy.published_at = timezone.now()
        vacancy.closed_at = None
        vacancy.save(update_fields=["status", "published_at", "closed_at", "updated_at"])
        audit(request.user, "vacancy.published", vacancy, {}, request)
        from .alerts import send_job_alerts

        send_job_alerts(vacancy)
        return Response(self.get_serializer(self.get_queryset().get(pk=vacancy.pk)).data)

    @action(detail=True, methods=["post"])
    def close(self, request, pk=None):
        vacancy = self.get_object()
        if vacancy.status != Vacancy.Status.PUBLISHED:
            return Response({"detail": "Only published jobs can be closed.", "errors": {}}, status=400)
        vacancy.status = Vacancy.Status.CLOSED
        vacancy.closed_at = timezone.now()
        vacancy.save(update_fields=["status", "closed_at", "updated_at"])
        audit(request.user, "vacancy.closed", vacancy, {}, request)
        # Tell applicants still in progress, so nobody waits on a closed job without knowing (FR-07).
        for app in vacancy.applications.filter(status__in=OPEN_STATUSES).select_related("applicant"):
            notify(app.applicant, Notification.Type.VACANCY_CLOSED, f"{vacancy.title} is no longer accepting applications",
                   "Your application is still being considered and you will be updated on its status.", f"/applications/{app.pk}")
        return Response(self.get_serializer(self.get_queryset().get(pk=vacancy.pk)).data)

    @action(detail=True, methods=["post"])
    def duplicate(self, request, pk=None):
        src = self.get_object()
        skills = list(src.skills.all())
        copy = Vacancy.objects.create(
            employer=src.employer, created_by=request.user, category=src.category, title=src.title, summary=src.summary,
            description=src.description, responsibilities=src.responsibilities, qualifications=src.qualifications,
            benefits=src.benefits, employment_type=src.employment_type, work_mode=src.work_mode,
            experience_level=src.experience_level, city=src.city, province=src.province, salary_min=src.salary_min,
            salary_max=src.salary_max, salary_visible=src.salary_visible, openings=src.openings,
        )
        copy.skills.set(skills)
        return Response(self.get_serializer(self.get_queryset().get(pk=copy.pk)).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"])
    def shortlist(self, request, pk=None):
        from rest_framework.exceptions import ValidationError

        from apps.applications.lifecycle import Status
        from apps.applications.models import Application
        from apps.applications.serializers import CandidateRowSerializer

        raw_limit = request.query_params.get("limit", "5")
        if raw_limit not in {"3", "5", "10"}:
            raise ValidationError({"limit": "Choose 3, 5 or 10 candidates."})

        vacancy = self.get_object()
        applications = list(
            Application.objects.filter(vacancy=vacancy)
            .exclude(status__in=[Status.WITHDRAWN, Status.REJECTED])
            .select_related("applicant__jobseeker_profile", "vacancy__employer", "resume")
            .prefetch_related("applicant__jobseeker_profile__skills", "vacancy__skills")
            .order_by("-submitted_at", "-pk")
        )
        rows = CandidateRowSerializer(applications, many=True).data
        rows = sorted(rows, key=lambda row: -row["match"]["score"])
        limit = int(raw_limit)
        return Response({
            "vacancy": {"id": vacancy.pk, "title": vacancy.title},
            "limit": limit,
            "total_candidates": len(rows),
            "results": rows[:limit],
            "ranking_note": "Ranked by explainable profile and CV match. Suggestions only; recruiters decide every stage.",
        })
