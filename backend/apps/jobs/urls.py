from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("recruiter/jobs", views.RecruiterVacancyViewSet, basename="recruiter-jobs")

urlpatterns = [
    path("categories/", views.CategoryListView.as_view()),
    path("jobs/", views.PublicJobListView.as_view()),
    path("stats/public/", views.PublicStatsView.as_view()),
    path("jobs/saved/", views.SavedJobListView.as_view()),
    path("jobs/recommended/", views.RecommendedJobsView.as_view()),
    path("jobs/<slug:slug>/", views.PublicJobDetailView.as_view()),
    path("jobs/<slug:slug>/save/", views.SaveJobView.as_view()),
] + router.urls
