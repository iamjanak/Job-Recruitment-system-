from datetime import timedelta

from django.db.models import Count, OuterRef, Q, Subquery
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework import generics, mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.applications.models import Application
from apps.employers.models import Employer
from apps.jobs.models import Category, Vacancy
from apps.jobs.serializers import CategorySerializer
from apps.notifications.models import Notification
from apps.notifications.services import notify
from common.permissions import IsAdminRole

from .models import AuditLog, Report
from .serializers import (
    AdminEmployerSerializer,
    AdminReportSerializer,
    AdminUserSerializer,
    AdminVacancySerializer,
    AuditLogSerializer,
    ReportCreateSerializer,
)
from .services import audit


class ReportCreateView(generics.CreateAPIView):
    serializer_class = ReportCreateSerializer

    def perform_create(self, serializer):
        report = serializer.save(reporter=self.request.user)
        audit(self.request.user, "report.created", report, {"target_type": report.target_type, "target_id": report.target_id}, self.request)
        from apps.notifications.models import Notification
        from apps.notifications.services import notify_admins

        notify_admins(Notification.Type.ADMIN_NEW_REPORT, f"New report: {report.get_reason_display()}",
                      f"A {report.get_target_type_display().lower()} was reported. {report.details[:150]}", "/admin/reports")


class AdminStatsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        now = timezone.now()
        week_ago = now - timedelta(days=7)
        users = User.objects.all()
        return Response({
            "users": {
                "total": users.count(),
                "jobseekers": users.filter(role=User.Role.JOBSEEKER).count(),
                "recruiters": users.filter(role=User.Role.RECRUITER).count(),
                "new_this_week": users.filter(date_joined__gte=week_ago).count(),
                "suspended": users.filter(is_active=False).count(),
            },
            "employers": {
                "pending": Employer.objects.filter(verification_status=Employer.Verification.PENDING).count(),
                "verified": Employer.objects.filter(verification_status=Employer.Verification.VERIFIED).count(),
            },
            "vacancies": {
                "live": Vacancy.objects.public().count(),
                "hidden": Vacancy.objects.filter(is_hidden=True).count(),
                "new_this_week": Vacancy.objects.filter(published_at__gte=week_ago).count(),
            },
            "applications": {
                "total": Application.objects.count(),
                "this_week": Application.objects.filter(submitted_at__gte=week_ago).count(),
            },
            "reports": {"open": Report.objects.filter(status=Report.Status.OPEN).count()},
            "recent_applications": [
                {"id": a.pk, "applicant_name": a.applicant.full_name, "vacancy_title": a.vacancy.title, "employer_name": a.vacancy.employer.name,
                 "status": a.status, "status_label": a.get_status_display(), "submitted_at": a.submitted_at}
                for a in Application.objects.select_related("applicant", "vacancy__employer").order_by("-submitted_at")[:6]
            ],
        })


class AdminUserViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAdminRole]
    serializer_class = AdminUserSerializer
    filterset_fields = ["role", "is_active"]

    def get_queryset(self):
        qs = User.objects.select_related("employer").order_by("-date_joined")
        q = (self.request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(Q(email__icontains=q) | Q(first_name__icontains=q) | Q(last_name__icontains=q))
        return qs

    @action(detail=True, methods=["post"])
    def suspend(self, request, pk=None):
        user = self.get_object()
        if user.pk == request.user.pk:
            return Response({"detail": "You cannot suspend your own account.", "errors": {}}, status=400)
        reason = (request.data.get("reason") or "").strip()
        if not reason:
            return Response({"detail": "Give a reason for the audit log.", "errors": {"reason": ["Required."]}}, status=400)
        user.is_active = False
        user.save(update_fields=["is_active"])
        audit(request.user, "user.suspended", user, {"reason": reason[:300]}, request)
        return Response(self.get_serializer(user).data)

    @action(detail=True, methods=["post"])
    def reactivate(self, request, pk=None):
        user = self.get_object()
        user.is_active = True
        user.save(update_fields=["is_active"])
        audit(request.user, "user.reactivated", user, {}, request)
        return Response(self.get_serializer(user).data)


class AdminEmployerViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAdminRole]
    serializer_class = AdminEmployerSerializer
    filterset_fields = ["verification_status"]

    def get_queryset(self):
        qs = Employer.objects.select_related("owner").annotate(job_count=Count("vacancies")).order_by("verification_status", "-created_at")
        q = (self.request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(owner__email__icontains=q))
        return qs

    def _decide(self, request, new_status, ntype, title):
        employer = self.get_object()
        note = (request.data.get("note") or "").strip()[:500]
        if new_status == Employer.Verification.REJECTED and not note:
            return Response({"detail": "Tell the recruiter why, so they can fix it.", "errors": {"note": ["Required when rejecting."]}}, status=400)
        employer.verification_status = new_status
        employer.verification_note = note
        employer.verified_at = timezone.now() if new_status == Employer.Verification.VERIFIED else None
        employer.save(update_fields=["verification_status", "verification_note", "verified_at", "updated_at"])
        notify(employer.owner, ntype, title, note or "You can now publish vacancies.", "/recruiter/company")
        audit(request.user, f"employer.{new_status.lower()}", employer, {"note": note}, request)
        return Response(self.get_serializer(self.get_queryset().get(pk=employer.pk)).data)

    @action(detail=True, methods=["post"])
    def verify(self, request, pk=None):
        return self._decide(request, Employer.Verification.VERIFIED, Notification.Type.EMPLOYER_VERIFIED, "Your company profile is verified")

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        return self._decide(request, Employer.Verification.REJECTED, Notification.Type.EMPLOYER_REJECTED, "Company verification needs changes")


class AdminVacancyViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAdminRole]
    serializer_class = AdminVacancySerializer
    filterset_fields = ["status", "is_hidden"]

    def get_queryset(self):
        reports = Report.objects.filter(target_type=Report.TargetType.VACANCY, target_id=OuterRef("pk"), status=Report.Status.OPEN).values("target_id").annotate(c=Count("id")).values("c")
        qs = Vacancy.objects.select_related("employer").annotate(
            application_count=Count("applications"), open_reports=Coalesce(Subquery(reports), 0)
        ).order_by("-created_at")
        q = (self.request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(Q(title__icontains=q) | Q(employer__name__icontains=q))
        return qs

    @action(detail=True, methods=["post"])
    def hide(self, request, pk=None):
        v = self.get_object()
        reason = (request.data.get("reason") or "").strip()[:300]
        if not reason:
            return Response({"detail": "Give a reason. The recruiter will see it.", "errors": {"reason": ["Required."]}}, status=400)
        v.is_hidden, v.hidden_reason = True, reason
        v.save(update_fields=["is_hidden", "hidden_reason", "updated_at"])
        notify(v.employer.owner, Notification.Type.VACANCY_HIDDEN, f"\"{v.title}\" was hidden by a moderator", reason, f"/recruiter/jobs/{v.pk}")
        audit(request.user, "vacancy.hidden", v, {"reason": reason}, request)
        return Response(self.get_serializer(self.get_queryset().get(pk=v.pk)).data)

    @action(detail=True, methods=["post"])
    def unhide(self, request, pk=None):
        v = self.get_object()
        v.is_hidden, v.hidden_reason = False, ""
        v.save(update_fields=["is_hidden", "hidden_reason", "updated_at"])
        audit(request.user, "vacancy.unhidden", v, {}, request)
        return Response(self.get_serializer(self.get_queryset().get(pk=v.pk)).data)


class AdminReportViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    permission_classes = [IsAdminRole]
    serializer_class = AdminReportSerializer
    filterset_fields = ["status", "target_type"]

    def get_queryset(self):
        return Report.objects.select_related("reporter", "resolved_by").order_by("status", "-created_at")

    def _close(self, request, new_status):
        report = self.get_object()
        if report.status != Report.Status.OPEN:
            return Response({"detail": "This report is already closed.", "errors": {}}, status=400)
        report.status = new_status
        report.resolution_note = (request.data.get("note") or "").strip()[:1000]
        report.resolved_by = request.user
        report.resolved_at = timezone.now()
        report.save()
        audit(request.user, f"report.{new_status.lower()}", report, {"note": report.resolution_note}, request)
        return Response(self.get_serializer(report).data)

    @action(detail=True, methods=["post"])
    def resolve(self, request, pk=None):
        return self._close(request, Report.Status.RESOLVED)

    @action(detail=True, methods=["post"])
    def dismiss(self, request, pk=None):
        return self._close(request, Report.Status.DISMISSED)


class AdminAuditLogView(generics.ListAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = AuditLogSerializer

    def get_queryset(self):
        qs = AuditLog.objects.select_related("actor")
        action_ = self.request.query_params.get("action")
        if action_:
            qs = qs.filter(action__startswith=action_)
        return qs


class AdminCategoryViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminRole]
    serializer_class = CategorySerializer
    pagination_class = None
    queryset = Category.objects.all()

    def perform_create(self, serializer):
        from django.utils.text import slugify

        serializer.save(slug=slugify(serializer.validated_data["name"]))

    def destroy(self, request, *args, **kwargs):
        cat = self.get_object()
        if cat.vacancies.exists():
            return Response({"detail": "This category is used by vacancies and cannot be deleted.", "errors": {}}, status=400)
        cat.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminApplicationViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Read-only oversight of every application on the platform. Admins cannot change stages; recruiters do."""

    permission_classes = [IsAdminRole]
    filterset_fields = ["status", "vacancy"]

    def get_serializer_class(self):
        from .serializers import AdminApplicationSerializer

        return AdminApplicationSerializer

    def get_queryset(self):
        from django.db.models import Q

        qs = Application.objects.select_related("applicant", "vacancy__employer").order_by("-submitted_at")
        q = (self.request.query_params.get("q") or "").strip()
        if q:
            qs = qs.filter(
                Q(applicant__first_name__icontains=q) | Q(applicant__last_name__icontains=q) | Q(applicant__email__icontains=q)
                | Q(vacancy__title__icontains=q) | Q(vacancy__employer__name__icontains=q)
            )
        return qs
