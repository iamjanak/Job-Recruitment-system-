from django.urls import path

from . import views

urlpatterns = [
    path("recruiter/applications/<int:application_id>/interviews/", views.ScheduleInterviewView.as_view()),
    path("interviews/", views.InterviewListView.as_view()),
    path("interviews/<int:pk>/", views.InterviewDetailView.as_view()),
    path("interviews/<int:pk>/join/", views.JoinCallView.as_view()),
    path("interviews/<int:pk>/signals/", views.SignalView.as_view()),
]
