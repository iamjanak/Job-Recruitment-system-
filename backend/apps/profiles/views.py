from django.db import transaction
from django.http import FileResponse, Http404
from rest_framework import generics, mixins, parsers, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from common.permissions import IsJobseeker

from .models import JobseekerProfile, Resume, Skill
from .serializers import CVBuilderSerializer, EducationSerializer, ExperienceSerializer, JobseekerProfileSerializer, ResumeSerializer


def _profile(user):
    profile, _ = JobseekerProfile.objects.get_or_create(user=user)
    return profile


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = JobseekerProfileSerializer
    permission_classes = [IsJobseeker]

    def get_object(self):
        return _profile(self.request.user)


class EducationViewSet(viewsets.ModelViewSet):
    serializer_class = EducationSerializer
    permission_classes = [IsJobseeker]
    pagination_class = None

    def get_queryset(self):
        return _profile(self.request.user).education.all()

    def perform_create(self, serializer):
        serializer.save(profile=_profile(self.request.user))


class ExperienceViewSet(EducationViewSet):
    serializer_class = ExperienceSerializer

    def get_queryset(self):
        return _profile(self.request.user).experience.all()


class ResumeViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    serializer_class = ResumeSerializer
    permission_classes = [IsJobseeker]
    parser_classes = [parsers.MultiPartParser, parsers.FormParser]
    pagination_class = None

    def get_queryset(self):
        return _profile(self.request.user).resumes.all()

    def perform_create(self, serializer):
        profile = _profile(self.request.user)
        if profile.resumes.count() >= 5:
            from rest_framework.exceptions import ValidationError

            raise ValidationError({"file": ["You can keep up to 5 CVs. Delete one first."]})
        f = serializer.validated_data["file"]
        first = not profile.resumes.exists()
        from .cvtext import extract_text

        text = extract_text(f, f.name)
        serializer.save(profile=profile, original_name=f.name[:200], size_bytes=f.size, is_default=first, text=text)

    def perform_destroy(self, instance):
        from apps.applications.lifecycle import OPEN_STATUSES
        from rest_framework.exceptions import ValidationError

        if instance.applications.filter(status__in=OPEN_STATUSES).exists():
            raise ValidationError({"detail": "This CV is attached to an active application, so recruiters still need it. Withdraw the application first."})
        was_default = instance.is_default
        instance.file.delete(save=False)
        instance.delete()
        if was_default:
            nxt = self.get_queryset().first()
            if nxt:
                nxt.is_default = True
                nxt.save(update_fields=["is_default"])

    @action(detail=True, methods=["post"], url_path="make-default")
    def make_default(self, request, pk=None):
        resume = self.get_object()
        with transaction.atomic():
            self.get_queryset().update(is_default=False)
            resume.is_default = True
            resume.save(update_fields=["is_default"])
        return Response(ResumeSerializer(resume).data)


class ResumeDownloadView(APIView):
    """CVs are never public. Allowed: the owner, a recruiter the owner applied to, or an admin."""

    def get(self, request, pk):
        resume = Resume.objects.select_related("profile__user").filter(pk=pk).first()
        if resume is None or not can_view_resume(request.user, resume):
            raise Http404
        try:
            fh = resume.file.open("rb")
        except FileNotFoundError:
            raise Http404
        return FileResponse(fh, as_attachment=True, filename=resume.original_name)


def can_view_resume(user, resume):
    if user.role == User.Role.ADMIN:
        return True
    if resume.profile.user_id == user.pk:
        return True
    if user.role == User.Role.RECRUITER:
        return resume.applications.filter(vacancy__employer__owner=user).exists()
    return False


class SkillSuggestView(APIView):
    """Autocomplete for skill chips."""

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        qs = Skill.objects.all()
        if q:
            qs = qs.filter(name__icontains=q)
        return Response([s.name for s in qs[:15]])


class CVBuilderView(APIView):
    """GET/PUT the CV builder's extra sections. Everything else on the CV comes from the profile."""

    permission_classes = [IsJobseeker]

    def _draft(self, request):
        from .models import CVBuilderDraft

        draft, _ = CVBuilderDraft.objects.get_or_create(profile=_profile(request.user))
        return draft

    def get(self, request):
        return Response(CVBuilderSerializer(self._draft(request)).data)

    def put(self, request):
        draft = self._draft(request)
        serializer = CVBuilderSerializer(draft, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class CVBuilderPDFView(CVBuilderView):
    """POST: download the built CV as a PDF. POST with save=true also stores it as one of the user's CVs."""

    def post(self, request):
        from django.core.files.base import ContentFile
        from django.http import HttpResponse

        from .cvpdf import build_cv_pdf
        from .cvtext import extract_text

        profile = _profile(request.user)
        draft = self._draft(request)
        pdf = build_cv_pdf(profile, draft)
        filename = f"CV - {request.user.full_name}.pdf"
        if str(request.data.get("save", "")).lower() not in ("1", "true"):
            response = HttpResponse(pdf, content_type="application/pdf")
            response["Content-Disposition"] = f'attachment; filename="{filename}"'
            return response

        import io

        text = extract_text(io.BytesIO(pdf), filename)
        # Replace the previous built CV unless an active application still uses it.
        from apps.applications.lifecycle import OPEN_STATUSES

        previous = profile.resumes.filter(built_with_builder=True).exclude(applications__status__in=OPEN_STATUSES).first()
        if previous is None and profile.resumes.count() >= 5:
            return Response({"detail": "You can keep up to 5 CVs. Delete one before saving a new one.", "errors": {}}, status=400)
        with transaction.atomic():
            if previous:
                previous.file.delete(save=False)
                resume = previous
            else:
                resume = Resume(profile=profile, built_with_builder=True, is_default=not profile.resumes.exists())
            resume.file.save("cv.pdf", ContentFile(pdf), save=False)
            resume.original_name = filename[:200]
            resume.size_bytes = len(pdf)
            resume.text = text
            resume.save()
        return Response(ResumeSerializer(resume).data, status=201)
