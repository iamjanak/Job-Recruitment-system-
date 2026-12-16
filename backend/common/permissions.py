from rest_framework.permissions import BasePermission

from apps.accounts.models import User


class IsJobseeker(BasePermission):
    message = "Only jobseeker accounts can do this."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == User.Role.JOBSEEKER)


class IsRecruiter(BasePermission):
    message = "Only recruiter accounts can do this."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == User.Role.RECRUITER)


class IsAdminRole(BasePermission):
    message = "Only administrators can do this."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == User.Role.ADMIN)
