from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("profile/education", views.EducationViewSet, basename="education")
router.register("profile/experience", views.ExperienceViewSet, basename="experience")
router.register("profile/resumes", views.ResumeViewSet, basename="resume")

urlpatterns = [
    path("profile/", views.ProfileView.as_view()),
    path("profile/cv-builder/", views.CVBuilderView.as_view()),
    path("profile/cv-builder/pdf/", views.CVBuilderPDFView.as_view()),
    path("resumes/<int:pk>/download/", views.ResumeDownloadView.as_view()),
    path("skills/", views.SkillSuggestView.as_view()),
] + router.urls
