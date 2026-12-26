import base64
import binascii
import logging

from django.contrib.auth.models import Group, User
from django.db import DatabaseError, transaction
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle, UserRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenViewBase

from Accounts.models import AccountSignIn
from GoldFrenAPI.Authentication.Account_Queries import users_for_group
from GoldFrenAPI.Authentication.Auth_Permissions import (
    CanAccessUser, CanAddUsers, CanViewUserAudit, CanViewUsers, IsInternalUser, has_catalog_access,
)
from GoldFrenAPI.Authentication.Auth_Serializers import (
    RECENT_SIGN_INS, ChangePasswordSerializer, GroupBasedAccessTokenSerializer, OwnProfileSerializer,
    RegisterUserSerializer, UpdateUserSerializer, UserSerializer, dashboard_user,
)
from GoldFrenAPI.Services.audit import AuditFilterSerializer, AuditLogFilterSerializer, audit_page, record_account_event
from goldfren.database import CORE_DB


logger = logging.getLogger(__name__)


class AccountWriteThrottle(UserRateThrottle):
    """Limit account changes per authenticated caller."""

    scope = "account_write"


class Login_View(TokenViewBase):
    """Accept the existing Basic login request and issue a bearer token."""

    serializer_class = GroupBasedAccessTokenSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request, *args, **kwargs):
        """Decode Basic credentials and validate them through Django authentication."""
        scheme, _, credentials = request.headers.get("Authorization", "").partition(" ")
        error_response = Response({"error": "Unauthorized access attempt"}, status=status.HTTP_401_UNAUTHORIZED)
        if scheme.lower() != "basic" or not credentials or len(credentials) > 8192:
            return error_response

        try:
            decoded = base64.b64decode(credentials, validate=True).decode("utf-8")
        except (binascii.Error, ValueError):
            return error_response
        username, _, password = decoded.partition(":")
        if not username or not password:
            return error_response

        serializer = self.get_serializer(data={"username": username, "password": password})
        try:
            serializer.is_valid(raise_exception=True)
        except DatabaseError as error:
            return account_database_error(error)
        return Response(serializer.validated_data, headers={"Cache-Control": "no-store"})


@api_view(["GET"])
@permission_classes([IsInternalUser])
def get_dashboard_session(request):
    """Verify the current dashboard session and return the account permissions."""
    return Response(dashboard_user(request.user), headers={"Cache-Control": "no-store"})


@api_view(["GET"])
@permission_classes([IsInternalUser])
def get_account_activity(request):
    """Return only the signed-in account's profile dates and recent sign-ins."""
    try:
        sign_ins = list(AccountSignIn.objects.filter(user=request.user)
                        .values("id", "signed_in_at", "ip_address")[:RECENT_SIGN_INS])
    except DatabaseError as error:
        return account_database_error(error)
    return Response({
        "member_since": request.user.date_joined,
        "sign_ins": sign_ins,
    }, headers={"Cache-Control": "no-store"})


def audit_response(request, actor_id=None):
    filter_class = AuditLogFilterSerializer if actor_id is None else AuditFilterSerializer
    filters = filter_class(data=request.query_params)
    filters.is_valid(raise_exception=True)
    try:
        page = audit_page(actor_id, **filters.validated_data)
    except DatabaseError as error:
        return account_database_error(error)
    return Response(page, headers={"Cache-Control": "no-store"})


@api_view(["GET"])
@permission_classes([IsInternalUser])
def get_own_audit(request):
    """Return only the signed-in actor's audit events."""
    return audit_response(request, request.user.pk)


@api_view(["GET"])
@permission_classes([CanViewUserAudit])
def get_user_audit(request, user_id):
    """Return the chosen account's audit events to authorized administrators."""
    try:
        get_object_or_404(User, pk=user_id)
    except DatabaseError as error:
        return account_database_error(error)
    return audit_response(request, user_id)


@api_view(["GET"])
@permission_classes([CanViewUserAudit])
def get_audit_log(request):
    """Return audit records across accounts to administrators with audit access."""
    return audit_response(request)


@api_view(["POST"])
@permission_classes([IsInternalUser])
@throttle_classes([AccountWriteThrottle])
def record_sign_out(request):
    """Record an explicit dashboard sign-out."""
    try:
        record_account_event(request.user.pk, "signed_out")
    except DatabaseError as error:
        return account_database_error(error)
    return Response({"message": "Sign-out recorded."}, headers={"Cache-Control": "no-store"})


@api_view(["PATCH"])
@permission_classes([IsInternalUser])
@throttle_classes([AccountWriteThrottle])
def update_own_profile(request):
    """Update profile details for the authenticated catalog user."""
    try:
        with transaction.atomic(using=CORE_DB):
            user = get_object_or_404(User.objects.select_for_update(), pk=request.user.pk, is_active=True)
            if not has_catalog_access(user):
                raise PermissionDenied("An active internal account is required.")
            serializer = OwnProfileSerializer(user, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            changed = [field for field, value in serializer.validated_data.items() if getattr(user, field) != value]
            serializer.save()
            if changed:
                record_account_event(user.pk, "profile_updated", fields=changed)
            return Response(dashboard_user(user), headers={"Cache-Control": "no-store"})
    except DatabaseError as error:
        return account_database_error(error)


@api_view(["POST"])
@permission_classes([CanAddUsers])
@throttle_classes([AccountWriteThrottle])
def Register_User(request):
    """Create an account after checking the caller's account creation permission."""
    serializer = RegisterUserSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    try:
        user = serializer.save()
    except (DatabaseError, Group.DoesNotExist) as error:
        return account_database_error(error)
    return Response({"message": "User created successfully", "id": user.pk, "user_id": user.pk},
                    status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsInternalUser])
@throttle_classes([AccountWriteThrottle])
def change_user_password(request):
    """Change the authenticated user's password while holding a lock on the account."""
    try:
        with transaction.atomic(using=CORE_DB):
            user = get_object_or_404(User.objects.select_for_update(), pk=request.user.pk, is_active=True)
            serializer = ChangePasswordSerializer(data=request.data, context={"user": user})
            serializer.is_valid(raise_exception=True)
            serializer.save()
            record_account_event(user.pk, "password_changed")
    except DatabaseError as error:
        return account_database_error(error)
    return Response({"message": "Password changed successfully"})


def account_database_error(error):
    """Log the failure type and return a generic account service error."""
    logger.error("Account operation failed", extra={"error_type": type(error).__name__})
    return Response({"error": "Account service unavailable."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)


@api_view(["GET"])
@permission_classes([CanViewUsers])
def get_users(request):
    """Return the legacy account list with the same permissions as the versioned list."""
    try:
        users = users_for_group(request.query_params.get("group"), request.user.pk).order_by("pk")
        return Response(UserSerializer(users, many=True).data, headers={"Cache-Control": "no-store"})
    except DatabaseError as error:
        return account_database_error(error)


class UserDetailView(APIView):
    """Read or update one account with method-specific permissions."""

    permission_classes = [CanAccessUser]
    throttle_classes = [AccountWriteThrottle]

    def get(self, request, user_id):
        """Return the user profile to an authorized account viewer."""
        try:
            user = get_object_or_404(User.objects.prefetch_related("groups"), pk=user_id)
            return Response(UserSerializer(user).data, headers={"Cache-Control": "no-store"})
        except DatabaseError as error:
            return account_database_error(error)

    def patch(self, request, user_id):
        """Apply allowed changes under an account lock."""
        try:
            with transaction.atomic(using=CORE_DB):
                user = get_object_or_404(User.objects.select_for_update(), pk=user_id)
                self.check_object_permissions(request, user)
                serializer = UpdateUserSerializer(
                    user, data=request.data, partial=True, context={"request": request},
                )
                serializer.is_valid(raise_exception=True)
                changed = [field for field, value in serializer.validated_data.items() if getattr(user, field) != value]
                serializer.save()
                if changed:
                    record_account_event(request.user.pk, "account_updated", target=user, fields=changed)
                return Response(UserSerializer(user).data, headers={"Cache-Control": "no-store"})
        except DatabaseError as error:
            return account_database_error(error)

    def put(self, request, user_id):
        """Keep the dashboard's existing update method for partial profile changes."""
        return self.patch(request, user_id)
