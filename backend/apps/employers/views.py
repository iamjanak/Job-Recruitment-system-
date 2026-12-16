import mimetypes

from django.db.models import Count, Q
from django.http import FileResponse, Http404
from django.utils import timezone
from rest_framework import parsers, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.moderation.services import audit
from common.permissions import IsRecruiter

from .models import Employer
from .serializers import EmployerSerializer, PublicEmployerSerializer


class MyEmployerView(APIView):
    permission_classes = [IsRecruiter]
    parser_classes = [parsers.JSONParser, parsers.MultiPartParser, parsers.FormParser]

    def get(self, request):
        employer = getattr(request.user, "employer", None)
        if employer is None:
            return Response({"detail": "No company profile yet.", "errors": {}}, status=404)
        return Response(EmployerSerializer(employer).data)

    def post(self, request):
        if hasattr(request.user, "employer"):
            return Response({"detail": "You already have a company profile.", "errors": {}}, status=400)
        serializer = EmployerSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        employer = serializer.save(owner=request.user)
        request.user.onboarding_complete = True
        request.user.save(update_fields=["onboarding_complete"])
        audit(request.user, "employer.created", employer, {}, request)
        from apps.notifications.models import Notification
        from apps.notifications.services import notify_admins

        notify_admins(Notification.Type.ADMIN_EMPLOYER_PENDING, f"{employer.name} is waiting for verification",
                      f"Registered by {request.user.full_name}.", "/admin/employers")
        return Response(EmployerSerializer(employer).data, status=status.HTTP_201_CREATED)

    def patch(self, request):
        employer = getattr(request.user, "employer", None)
        if employer is None:
            raise Http404
        serializer = EmployerSerializer(employer, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        identity_changed = any(k in serializer.validated_data for k in ("name", "website")) and employer.verification_status == Employer.Verification.REJECTED
        employer = serializer.save()
        if identity_changed:
            # A rejected employer that fixes its details goes back into the review queue.
            employer.verification_status = Employer.Verification.PENDING
            employer.save(update_fields=["verification_status"])
            from apps.notifications.models import Notification
            from apps.notifications.services import notify_admins

            notify_admins(Notification.Type.ADMIN_EMPLOYER_PENDING, f"{employer.name} updated its details for review",
                          "The company was rejected before and has sent changes.", "/admin/employers")
        return Response(EmployerSerializer(employer).data)


class PublicEmployerView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, slug):
        today = timezone.localdate()
        employer = (
            Employer.objects.filter(slug=slug, verification_status=Employer.Verification.VERIFIED, owner__is_active=True)
            .annotate(open_jobs=Count("vacancies", filter=Q(vacancies__status="PUBLISHED", vacancies__closing_date__gte=today, vacancies__is_hidden=False)))
            .first()
        )
        if employer is None:
            raise Http404
        return Response(PublicEmployerSerializer(employer).data)


class EmployerLogoView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get(self, request, slug):
        employer = Employer.objects.filter(slug=slug).first()
        if not employer or not employer.logo:
            raise Http404
        try:
            fh = employer.logo.open("rb")
        except FileNotFoundError:
            raise Http404
        ctype = mimetypes.guess_type(employer.logo.name)[0] or "application/octet-stream"
        response = FileResponse(fh, content_type=ctype)
        response["Cache-Control"] = "public, max-age=3600"
        response["X-Content-Type-Options"] = "nosniff"
        return response
