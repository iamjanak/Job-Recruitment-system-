import logging

from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from drf_spectacular.utils import extend_schema
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from apps.moderation.services import audit

from .models import User
from .serializers import (
    ChangePasswordSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    UserSerializer,
)

logger = logging.getLogger(__name__)


def _set_refresh_cookie(response, refresh):
    response.set_cookie(
        settings.REFRESH_COOKIE_NAME,
        str(refresh),
        max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
        httponly=True,
        secure=settings.REFRESH_COOKIE_SECURE,
        samesite="Lax",
        path="/api/v1/auth/",
    )


def _token_response(user, status_code=status.HTTP_200_OK):
    refresh = RefreshToken.for_user(user)
    response = Response({"access": str(refresh.access_token), "user": UserSerializer(user).data}, status=status_code)
    _set_refresh_cookie(response, refresh)
    return response


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth"

    @extend_schema(request=RegisterSerializer, responses={201: UserSerializer})
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        if user.role == User.Role.JOBSEEKER:
            from apps.profiles.models import JobseekerProfile

            JobseekerProfile.objects.get_or_create(user=user)
        audit(user, "user.registered", user, {"role": user.role}, request)
        return _token_response(user, status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth"

    def post(self, request):
        email = (request.data.get("email") or "").strip().lower()
        password = request.data.get("password") or ""
        user = authenticate(request, email=email, password=password)
        if user is None:
            # Same message for unknown email and wrong password (no account enumeration).
            existing = User.objects.filter(email__iexact=email).first()
            if existing and not existing.is_active and existing.check_password(password):
                return Response({"detail": "This account has been suspended. Contact support.", "errors": {}}, status=403)
            return Response({"detail": "Incorrect email or password.", "errors": {}}, status=400)
        return _token_response(user)


class GoogleLoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth"

    def post(self, request):
        if not settings.GOOGLE_CLIENT_ID:
            return Response(
                {"detail": "Google sign-in is not configured on this server.", "errors": {}},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        credential = (request.data.get("credential") or "").strip()
        if not credential:
            return Response({"detail": "Google sign-in credential is required.", "errors": {}}, status=status.HTTP_400_BAD_REQUEST)
        try:
            from google.auth.transport import requests as google_requests
            from google.oauth2 import id_token

            claims = id_token.verify_oauth2_token(
                credential,
                google_requests.Request(),
                settings.GOOGLE_CLIENT_ID,
            )
        except ImportError:
            logger.exception("Google token verification dependency is unavailable.")
            return Response(
                {"detail": "Google sign-in is temporarily unavailable.", "errors": {}},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except ValueError as exc:
            logger.warning("Google ID token verification failed: %s", exc)
            return Response(
                {"detail": "Google could not verify this sign-in.", "errors": {}},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if not claims.get("email_verified"):
            return Response({"detail": "Your Google email could not be verified.", "errors": {}}, status=status.HTTP_401_UNAUTHORIZED)
        email = claims["email"].strip().lower()
        user = User.objects.filter(email__iexact=email).first()
        if user is None:
            name = (claims.get("name") or "").strip()
            parts = name.split(maxsplit=1)
            user = User.objects.create_user(
                email=email,
                password=None,
                first_name=parts[0] if parts else "Google",
                last_name=parts[1] if len(parts) > 1 else "User",
                role=User.Role.JOBSEEKER,
                onboarding_complete=False,
            )
            from apps.profiles.models import JobseekerProfile

            JobseekerProfile.objects.create(user=user)
            audit(user, "user.registered.google", user, {"provider": "google"}, request)
        elif not user.is_active:
            return Response({"detail": "This account has been suspended.", "errors": {}}, status=status.HTTP_403_FORBIDDEN)
        return _token_response(user)


class RefreshView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def post(self, request):
        raw = request.COOKIES.get(settings.REFRESH_COOKIE_NAME)
        if not raw:
            return Response({"detail": "Not signed in.", "errors": {}}, status=401)
        try:
            old = RefreshToken(raw)
            user = User.objects.get(pk=old["user_id"], is_active=True)
            old.blacklist()
        except (TokenError, User.DoesNotExist, KeyError):
            response = Response({"detail": "Session expired. Please sign in again.", "errors": {}}, status=401)
            response.delete_cookie(settings.REFRESH_COOKIE_NAME, path="/api/v1/auth/")
            return response
        return _token_response(user)


class LogoutView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def post(self, request):
        raw = request.COOKIES.get(settings.REFRESH_COOKIE_NAME)
        if raw:
            try:
                RefreshToken(raw).blacklist()
            except TokenError:
                pass
        response = Response(status=204)
        response.delete_cookie(settings.REFRESH_COOKIE_NAME, path="/api/v1/auth/")
        return response


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class ChangePasswordView(APIView):
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        audit(request.user, "user.password_changed", request.user, {}, request)
        return Response({"detail": "Password updated."})


class PasswordResetRequestView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(email__iexact=serializer.validated_data["email"], is_active=True).first()
        if user:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            link = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
            send_mail(
                "Reset your JobBridge password",
                f"Hi {user.first_name},\n\nUse this link to set a new password. It expires in 1 hour:\n{link}\n\n"
                "If you did not ask for this, you can ignore this email.",
                None,
                [user.email],
            )
        # Always the same response so emails cannot be enumerated.
        return Response({"detail": "If an account exists for that email, a reset link has been sent."})


class PasswordResetConfirmView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password"])
        audit(user, "user.password_reset", user, {}, request)
        return Response({"detail": "Password has been reset. You can now sign in."})
