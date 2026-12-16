from django.urls import path
from rest_framework.routers import SimpleRouter

from . import analytics, views

router = SimpleRouter()
router.register("applications", views.SeekerApplicationViewSet, basename="seeker-applications")
router.register("recruiter/applications", views.RecruiterApplicationViewSet, basename="recruiter-applications")

urlpatterns = [
    path("jobs/<slug:slug>/apply/", views.ApplyView.as_view()),
    path("recruiter/jobs/<int:pk>/pipeline/", views.PipelineView.as_view()),
    path("recruiter/pipeline/", views.CentralPipelineView.as_view()),
    path("recruiter/analytics/", analytics.RecruiterAnalyticsView.as_view()),
    path("recruiter/exports/<str:kind>.csv", analytics.RecruiterReportView.as_view()),
    path("admin/analytics/", analytics.AdminAnalyticsView.as_view()),
    path("admin/exports/<str:kind>.csv", analytics.AdminReportView.as_view()),
] + router.urls
