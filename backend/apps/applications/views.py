from django.db import IntegrityError
from django.db.models import Count, Q
from django.http import Http404
from rest_framework import generics, mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.jobs.models import Vacancy
from common.permissions import IsJobseeker, IsRecruiter

from . import services
from .lifecycle import Status
from .models import Application
from .serializers import (
    ApplySerializer,
    BulkStatusSerializer,
    CandidateRowSerializer,
    RecruiterApplicationDetailSerializer,
    SeekerApplicationDetailSerializer,
    SeekerApplicationSerializer,
    StatusChangeSerializer,
)


class ApplyView(APIView):
    permission_classes = [IsJobseeker]
    throttle_scope = "apply"

    def post(self, request, slug):
        vacancy = Vacancy.objects.public().select_related("employer__owner").filter(slug=slug).first()
        if vacancy is None:
            return Response({"detail": "This job is closed or no longer available.", "errors": {}}, status=404)
        if Application.objects.filter(vacancy=vacancy, applicant=request.user).exclude(status=Status.WITHDRAWN).exists():
            return Response({"detail": "You have already applied for this job.", "errors": {}}, status=409)
        serializer = ApplySerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        resume = serializer.validated_data.get("resume_id")
        profile = request.user.jobseeker_profile
        if resume is None:
            resume = profile.resumes.filter(is_default=True).first() or profile.resumes.first()
        if resume is None:
            return Response({"detail": "Upload a CV to your profile before applying.", "errors": {"resume_id": ["A CV is required."]}}, status=400)
        try:
            app = services.submit_application(request.user, vacancy, resume, serializer.validated_data.get("cover_letter", ""), request)
        except IntegrityError:
            return Response({"detail": "You have already applied for this job.", "errors": {}}, status=409)
        return Response(SeekerApplicationDetailSerializer(app).data, status=status.HTTP_201_CREATED)


class SeekerApplicationViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsJobseeker]
    filterset_fields = ["status"]

    def get_queryset(self):
        user = self.request.user
        return (
            Application.objects.filter(applicant=user)
            .select_related("vacancy__employer", "conversation")
            .annotate(unread_messages=Count("conversation__messages", filter=Q(conversation__messages__pk__isnull=False, conversation__messages__read_at__isnull=True) & ~Q(conversation__messages__sender=user)))
            .order_by("-last_status_at")
        )

    def get_serializer_class(self):
        return SeekerApplicationDetailSerializer if self.action == "retrieve" else SeekerApplicationSerializer

    @action(detail=True, methods=["post"])
    def withdraw(self, request, pk=None):
        app = self.get_object()
        try:
            app = services.withdraw(app, request.user, (request.data.get("reason") or "")[:500], request)
        except services.TransitionError as e:
            return Response({"detail": str(e), "errors": {}}, status=400)
        return Response(SeekerApplicationDetailSerializer(self.get_queryset().get(pk=app.pk)).data)


class RecruiterApplicationViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    """Every queryset is scoped to the recruiter's own employer, so other applicants return 404."""

    permission_classes = [IsRecruiter]
    filterset_fields = ["status", "vacancy"]
    http_method_names = ["get", "patch", "post"]

    def get_queryset(self):
        qs = (
            Application.objects.filter(vacancy__employer__owner=self.request.user)
            .select_related("applicant__jobseeker_profile", "vacancy__employer", "resume", "conversation")
            .prefetch_related("applicant__jobseeker_profile__skills", "vacancy__skills")
            .order_by("-submitted_at")
        )
        q = (self.request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(Q(applicant__first_name__icontains=q) | Q(applicant__last_name__icontains=q) | Q(applicant__jobseeker_profile__headline__icontains=q))
        if self.request.query_params.get("active") == "1":
            qs = qs.exclude(status__in=[Status.WITHDRAWN, Status.REJECTED, Status.HIRED])
        return qs

    def get_serializer_class(self):
        if self.action in ("retrieve", "partial_update"):
            return RecruiterApplicationDetailSerializer
        return CandidateRowSerializer

    def retrieve(self, request, *args, **kwargs):
        app = self.get_object()
        if not app.seen_by_recruiter:
            app.seen_by_recruiter = True
            app.save(update_fields=["seen_by_recruiter"])
        return Response(self.get_serializer(app).data)

    def partial_update(self, request, *args, **kwargs):
        # Only private notes are editable here; status changes go through /status/ to be recorded.
        app = self.get_object()
        notes = request.data.get("recruiter_notes")
        if notes is None or len(notes) > 3000:
            return Response({"detail": "Send recruiter_notes (max 3000 characters).", "errors": {}}, status=400)
        app.recruiter_notes = notes
        app.save(update_fields=["recruiter_notes", "updated_at"])
        return Response(self.get_serializer(app).data)

    @action(detail=True, methods=["post"])
    def status(self, request, pk=None):
        app = self.get_object()
        serializer = StatusChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            app = services.change_status(app, actor=request.user, request=request, **serializer.validated_data)
        except services.TransitionError as e:
            return Response({"detail": str(e), "errors": {"to_status": [str(e)]}}, status=400)
        return Response(RecruiterApplicationDetailSerializer(self.get_queryset().get(pk=app.pk)).data)

    @action(detail=False, methods=["post"], url_path="bulk-status")
    def bulk_status(self, request):
        serializer = BulkStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        apps = list(self.get_queryset().filter(pk__in=data["application_ids"]))
        moved, skipped = [], []
        for app in apps:
            try:
                services.change_status(app, data["to_status"], request.user, data.get("note", ""), data["visible_to_applicant"], request)
                moved.append(app.pk)
            except services.TransitionError:
                skipped.append(app.pk)
        return Response({"moved": moved, "skipped": skipped})


def _columns(apps, sort):
    rows = CandidateRowSerializer(apps, many=True).data
    if sort == "match":
        # Optional view only; the default order is most recent activity, and nothing is moved automatically.
        rows = sorted(rows, key=lambda r: -r["match"]["score"])
    columns = []
    for s in Status:
        items = [r for r in rows if r["status"] == s]
        columns.append({"status": s.value, "label": s.label, "count": len(items), "applications": items})
    return columns


def _pipeline_qs(qs):
    return qs.select_related("applicant__jobseeker_profile", "vacancy__employer", "resume").prefetch_related(
        "applicant__jobseeker_profile__skills", "vacancy__skills"
    ).order_by("-last_status_at")


class PipelineView(APIView):
    """Applications for one vacancy grouped by stage, for the kanban board."""

    permission_classes = [IsRecruiter]

    def get(self, request, pk):
        vacancy = Vacancy.objects.filter(pk=pk, employer__owner=request.user).first()
        if vacancy is None:
            raise Http404
        apps = _pipeline_qs(vacancy.applications.all())
        return Response({
            "vacancy": {"id": vacancy.pk, "title": vacancy.title, "slug": vacancy.slug, "status": vacancy.status},
            "columns": _columns(apps, request.query_params.get("sort")),
        })


class CentralPipelineView(APIView):
    """One board for every candidate across all of the recruiter's jobs (filter by job, search, recent only)."""

    permission_classes = [IsRecruiter]

    def get(self, request):
        qs = Application.objects.filter(vacancy__employer__owner=request.user)
        job = request.query_params.get("job")
        if job and job.isdigit():
            qs = qs.filter(vacancy_id=int(job))
        q = (request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(Q(applicant__first_name__icontains=q) | Q(applicant__last_name__icontains=q) | Q(vacancy__title__icontains=q))
        if request.query_params.get("include_closed") != "1":
            qs = qs.exclude(status=Status.WITHDRAWN)
        apps = list(_pipeline_qs(qs)[:400])
        jobs = Vacancy.objects.filter(employer__owner=request.user).exclude(status=Vacancy.Status.DRAFT).values("id", "title", "status").order_by("-created_at")
        return Response({"jobs": list(jobs), "total": len(apps), "columns": _columns(apps, request.query_params.get("sort"))})
