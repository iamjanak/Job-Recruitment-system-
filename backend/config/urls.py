from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

from apps.applications.dashboards import RecruiterDashboardView, SeekerDashboardView


def health(request):
    return JsonResponse({"status": "ok"})


api_v1 = [
    path("health/", health),
    path("auth/", include("apps.accounts.urls")),
    path("dashboard/seeker/", SeekerDashboardView.as_view()),
    path("dashboard/recruiter/", RecruiterDashboardView.as_view()),
    path("", include("apps.profiles.urls")),
    path("", include("apps.employers.urls")),
    path("", include("apps.applications.urls")),
    path("", include("apps.jobs.urls")),
    path("", include("apps.messaging.urls")),
    path("", include("apps.notifications.urls")),
    path("", include("apps.moderation.urls")),
    path("", include("apps.interviews.urls")),
]

urlpatterns = [
    path("django-admin/", admin.site.urls),
    path("api/v1/", include(api_v1)),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="docs"),
]
