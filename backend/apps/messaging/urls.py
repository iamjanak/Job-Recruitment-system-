from django.urls import path

from . import views

urlpatterns = [
    path("conversations/", views.ConversationListView.as_view()),
    path("conversations/<int:pk>/messages/", views.ConversationMessagesView.as_view()),
    path("conversations/by-application/<int:application_id>/", views.ConversationForApplicationView.as_view()),
]
