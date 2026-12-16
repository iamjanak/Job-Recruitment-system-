from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("admin/users", views.AdminUserViewSet, basename="admin-users")
router.register("admin/employers", views.AdminEmployerViewSet, basename="admin-employers")
router.register("admin/jobs", views.AdminVacancyViewSet, basename="admin-jobs")
router.register("admin/reports", views.AdminReportViewSet, basename="admin-reports")
router.register("admin/categories", views.AdminCategoryViewSet, basename="admin-categories")
router.register("admin/applications", views.AdminApplicationViewSet, basename="admin-applications")

urlpatterns = [
    path("reports/", views.ReportCreateView.as_view()),
    path("admin/stats/", views.AdminStatsView.as_view()),
    path("admin/audit-logs/", views.AdminAuditLogView.as_view()),
] + router.urls
