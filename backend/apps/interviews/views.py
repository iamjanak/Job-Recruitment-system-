from datetime import timedelta

from django.conf import settings
from django.db.models import Max, Q
from django.http import Http404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.applications import services as app_services
from apps.applications.lifecycle import Status
from apps.applications.models import Application
from apps.moderation.services import audit
from apps.notifications.models import Notification
from apps.notifications.services import notify
from common.permissions import IsRecruiter

from .models import Interview, InterviewSignal
from .serializers import InterviewSerializer, can_join

SIGNAL_KINDS = {"hello", "offer", "answer", "ice", "bye"}


def interviews_for(user):
    """Only the candidate and the recruiter who owns the job can see an interview."""
    return Interview.objects.filter(
        Q(application__applicant=user) | Q(application__vacancy__employer__owner=user)
    ).select_related("application__vacancy__employer", "application__applicant")


def _when(interview):
    local = timezone.localtime(interview.starts_at)
    return local.strftime("%a %d %b %Y, %H:%M")


class ScheduleInterviewView(APIView):
    permission_classes = [IsRecruiter]

    def post(self, request, application_id):
        app = Application.objects.filter(pk=application_id, vacancy__employer__owner=request.user).select_related("vacancy__employer", "applicant").first()
        if app is None:
            raise Http404
        if app.status not in (Status.SHORTLISTED, Status.INTERVIEW):
            return Response({"detail": "Shortlist the candidate before scheduling an interview.", "errors": {}}, status=400)
        serializer = InterviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        interview = serializer.save(application=app, scheduled_by=request.user)
        if app.status == Status.SHORTLISTED:
            app_services.change_status(app, Status.INTERVIEW, request.user, f"Interview scheduled for {_when(interview)}.", True, request)
        detail = f"{interview.get_mode_display()} on {_when(interview)} ({interview.duration_minutes} min)."
        if interview.location:
            detail += f" Location: {interview.location}."
        notify(app.applicant, Notification.Type.INTERVIEW_SCHEDULED, f"Interview: {app.vacancy.title}", detail, f"/interviews/{interview.pk}", email=True)
        audit(request.user, "interview.scheduled", interview, {"application": app.pk}, request)
        return Response(InterviewSerializer(interview).data, status=status.HTTP_201_CREATED)


class InterviewListView(generics.ListAPIView):
    serializer_class = InterviewSerializer

    def get_queryset(self):
        qs = interviews_for(self.request.user)
        if self.request.query_params.get("upcoming") == "1":
            qs = qs.filter(status=Interview.Status.SCHEDULED, starts_at__gte=timezone.now() - timedelta(hours=3))
        app_id = self.request.query_params.get("application")
        if app_id and app_id.isdigit():
            qs = qs.filter(application_id=int(app_id))
        return qs


class InterviewDetailView(APIView):
    def _get(self, request, pk):
        interview = interviews_for(request.user).filter(pk=pk).first()
        if interview is None:
            raise Http404
        return interview

    def get(self, request, pk):
        return Response(InterviewSerializer(self._get(request, pk)).data)

    def patch(self, request, pk):
        interview = self._get(request, pk)
        if request.user.pk != interview.application.vacancy.employer.owner_id:
            return Response({"detail": "Only the recruiter can change an interview.", "errors": {}}, status=403)
        new_status = request.data.get("status")
        if new_status in (Interview.Status.CANCELLED, Interview.Status.COMPLETED):
            if interview.status != Interview.Status.SCHEDULED:
                return Response({"detail": "This interview is already finished or cancelled.", "errors": {}}, status=400)
            interview.status = new_status
            interview.save(update_fields=["status", "updated_at"])
            if new_status == Interview.Status.CANCELLED:
                notify(interview.application.applicant, Notification.Type.INTERVIEW_UPDATED,
                       f"Interview cancelled: {interview.application.vacancy.title}",
                       (request.data.get("reason") or "")[:300], f"/applications/{interview.application_id}", email=True)
            audit(request.user, f"interview.{new_status.lower()}", interview, {}, request)
            return Response(InterviewSerializer(interview).data)
        serializer = InterviewSerializer(interview, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        interview = serializer.save()
        notify(interview.application.applicant, Notification.Type.INTERVIEW_UPDATED,
               f"Interview updated: {interview.application.vacancy.title}",
               f"Now {interview.get_mode_display().lower()} on {_when(interview)}.", f"/interviews/{interview.pk}", email=True)
        return Response(InterviewSerializer(interview).data)


class JoinCallView(InterviewDetailView):
    def post(self, request, pk):
        interview = self._get(request, pk)
        if not can_join(interview):
            return Response({"detail": "This call opens 30 minutes before the interview starts.", "errors": {}}, status=400)
        is_recruiter = request.user.pk == interview.application.vacancy.employer.owner_id
        InterviewSignal.objects.filter(created_at__lt=timezone.now() - timedelta(days=1)).delete()
        if is_recruiter and interview.call_started_at is None:
            interview.call_started_at = timezone.now()
            interview.save(update_fields=["call_started_at", "updated_at"])
            notify(interview.application.applicant, Notification.Type.INTERVIEW_STARTING,
                   f"{interview.application.vacancy.employer.name} has started your interview call",
                   "Join now from your interview page.", f"/interviews/{interview.pk}/call")
        last = interview.signals.filter(recipient=request.user).aggregate(m=Max("pk"))["m"] or 0
        other = interview.application.applicant if is_recruiter else interview.application.vacancy.employer.owner
        return Response({
            "role": "caller" if is_recruiter else "callee",
            "last_signal_id": last,
            "ice_servers": settings.WEBRTC_ICE_SERVERS,
            "mode": interview.mode,
            "vacancy_title": interview.application.vacancy.title,
            "other_name": other.full_name if is_recruiter else interview.application.vacancy.employer.name,
        })


class SignalView(InterviewDetailView):
    def get(self, request, pk):
        interview = self._get(request, pk)
        after = request.query_params.get("after", "0")
        after = int(after) if after.isdigit() else 0
        items = interview.signals.filter(recipient=request.user, pk__gt=after).order_by("pk")[:100]
        return Response([{"id": s.pk, "kind": s.kind, "payload": s.payload} for s in items])

    def post(self, request, pk):
        interview = self._get(request, pk)
        if not can_join(interview):
            return Response({"detail": "This call is not open.", "errors": {}}, status=400)
        kind = request.data.get("kind")
        payload = request.data.get("payload") or {}
        if kind not in SIGNAL_KINDS or not isinstance(payload, dict) or len(str(payload)) > 20000:
            return Response({"detail": "Invalid signal.", "errors": {}}, status=400)
        owner_id = interview.application.vacancy.employer.owner_id
        recipient_id = interview.application.applicant_id if request.user.pk == owner_id else owner_id
        sig = InterviewSignal.objects.create(interview=interview, sender=request.user, recipient_id=recipient_id, kind=kind, payload=payload)
        return Response({"id": sig.pk}, status=201)
