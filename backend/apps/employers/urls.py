from django.urls import path

from . import views

urlpatterns = [
    path("employer/", views.MyEmployerView.as_view()),
    path("employers/<slug:slug>/", views.PublicEmployerView.as_view()),
    path("employers/<slug:slug>/logo/", views.EmployerLogoView.as_view()),
]
