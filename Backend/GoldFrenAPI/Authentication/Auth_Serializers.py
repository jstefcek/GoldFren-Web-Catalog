import os
from datetime import datetime, timedelta, timezone
from ipaddress import ip_address

from django.conf import settings
from django.contrib.auth.models import Group, User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone as django_timezone
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework_simplejwt.serializers import TokenObtainSerializer
from rest_framework_simplejwt.tokens import AccessToken

from Accounts.models import AccountSignIn
from GoldFrenAPI.Authentication.Auth_Permissions import can_view_user_audit, has_catalog_access
from GoldFrenAPI.Services.audit import record_account_event
from goldfren.database import CORE_DB

RECENT_SIGN_INS = 5


def sign_in_ip(request):
    """Read a single IPv4 or IPv6 address from the configured request source."""
    if request is None:
        return None
    header = "HTTP_X_REAL_IP" if settings.GOLDFREN_TRUST_NGINX_IP else "REMOTE_ADDR"
    value = request.META.get(header, "").strip()
    if not value or "%" in value:
        return None
    try:
        return str(ip_address(value))
    except ValueError:
        return None


def dashboard_user(user):
    """Return display details and current permissions for an internal account."""
    return {
        "id": user.pk,
        "username": user.username,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "email": user.email,
        "isAdmin": user.is_staff,
        "isActive": user.is_active,
        "isInternal": True,
        "isSuperuser": user.is_superuser,
        "canViewUsers": user.has_perm("Accounts.view_catalog_accounts"),
        "canAddUsers": user.has_perm("Accounts.add_catalog_accounts"),
        "canChangeUsers": user.has_perm("Accounts.change_catalog_accounts"),
        "canViewAudit": can_view_user_audit(user),
    }


# Return the login response used by Internal and External clients.
class GroupBasedAccessTokenSerializer(TokenObtainSerializer):
    """Authenticate the account and return an access token with its actual expiration."""

    def __init__(self, *args, **kwargs):
        """Preserve password whitespace during login as during creation and changes."""
        super().__init__(*args, **kwargs)
        self.fields["password"].trim_whitespace = False

    def validate(self, attrs):
        """Set the lifetime and response fields using the authenticated account's role."""
        super().validate(attrs)
        user = self.user
        if has_catalog_access(user):
            group = "Internal"
            lifetime = int(os.getenv("INTERNAL_TOKEN_LIFETIME", "10800"))
        elif user.groups.filter(name="External").exists():
            group = "External"
            lifetime = int(os.getenv("EXTERNAL_TOKEN_LIFETIME", "1800"))
        else:
            raise AuthenticationFailed("No active account found with the given credentials")

        # Use the same token for the claims returned to the frontend.
        token = AccessToken.for_user(user)
        token.set_exp(lifetime=timedelta(seconds=lifetime))
        token["lifetime_seconds"] = lifetime
        token["group"] = group
        response = {
            "access": str(token),
            "generated": datetime.fromtimestamp(token["iat"], tz=timezone.utc),
            "expire": token["exp"],
            "lifetime_seconds": lifetime,
            "expire_date": datetime.fromtimestamp(token["exp"], tz=timezone.utc),
        }
        client_ip = None
        if group == "Internal":
            response["user"] = dashboard_user(user)
            client_ip = sign_in_ip(self.context.get("request"))
        self.record_sign_in(user, group, client_ip)
        return response

    @staticmethod
    def record_sign_in(user, group, client_ip):
        """Record authenticated sign-ins alongside the saved login timestamp."""
        with transaction.atomic(using=CORE_DB):
            account = User.objects.select_for_update().filter(pk=user.pk).first()
            allowed = account and account.is_active and (
                has_catalog_access(account) if group == "Internal" else account.groups.filter(name="External").exists()
            )
            if not allowed or account.password != user.password:
                raise AuthenticationFailed("No active account found with the given credentials")
            account.last_login = django_timezone.now()
            account.save(update_fields=["last_login"])
            record_account_event(account.pk, "signed_in", occurred_at=account.last_login)
            if group != "Internal":
                return

            history = AccountSignIn.objects.filter(user=account)
            history.create(user=account, signed_in_at=account.last_login, ip_address=client_ip)
            oldest = list(history.values_list("pk", flat=True)[RECENT_SIGN_INS:])
            if oldest:
                history.filter(pk__in=oldest).delete()


def check_password_rules(password, user, field):
    """Apply the configured Django password validators and return errors for the form field."""
    if not password.strip():
        raise serializers.ValidationError({field: "Password must contain a non-whitespace character."})
    try:
        validate_password(password, user)
    except DjangoValidationError as error:
        raise serializers.ValidationError({field: error.messages}) from error


class RegisterUserSerializer(serializers.ModelSerializer):
    """Validate a new Internal or External account and restrict staff assignment."""

    password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=1024)
    group = serializers.ChoiceField(choices=("Internal", "External"), default="Internal", write_only=True)

    class Meta:
        model = User
        fields = ("username", "password", "first_name", "last_name", "email", "is_staff", "group")

    def validate(self, data):
        """Validate the password against the proposed profile and check staff assignment."""
        actor = self.context["request"].user
        if data.get("is_staff") and not actor.is_superuser:
            raise PermissionDenied("Only superusers can assign staff status.")

        profile = {field: data[field] for field in ("username", "first_name", "last_name", "email") if field in data}
        check_password_rules(data["password"], User(**profile), "password")
        return data

    def create(self, validated_data):
        """Create the account and assign its group in one transaction on the core database."""
        group_name = validated_data.pop("group")
        try:
            with transaction.atomic(using=CORE_DB):
                group = Group.objects.get(name=group_name)
                if group.permissions.exists() and not self.context["request"].user.is_superuser:
                    raise PermissionDenied("Only superusers can create accounts in a privileged group.")
                user = User.objects.create_user(**validated_data)
                user.groups.add(group)
                record_account_event(self.context["request"].user.pk, "account_created", target=user)
        except IntegrityError as error:
            raise serializers.ValidationError({"username": "This username is already in use."}) from error
        return user


class ChangePasswordSerializer(serializers.Serializer):
    """Validate an active user's request to change their own password."""

    old_password = serializers.CharField(trim_whitespace=False, max_length=6144)
    new_password = serializers.CharField(trim_whitespace=False, max_length=1024)

    def validate(self, data):
        """Check the current password and apply the configured password validators."""
        user = self.context["user"]
        if not user.check_password(data["old_password"]):
            raise serializers.ValidationError({"old_password": "Old password is incorrect."})
        if data["old_password"] == data["new_password"]:
            raise serializers.ValidationError({"new_password": "New password must be different."})
        check_password_rules(data["new_password"], user, "new_password")
        return data

    def save(self):
        """Save the validated password using Django's password hashing."""
        user = self.context["user"]
        user.set_password(self.validated_data["new_password"])
        user.save(update_fields=["password"])
        return user


class UserSerializer(serializers.ModelSerializer):
    """Return user details and group names for the account dashboard."""

    groups = serializers.SlugRelatedField(many=True, slug_field="name", read_only=True)
    is_valid = serializers.BooleanField(source="is_active", read_only=True)

    class Meta:
        model = User
        fields = (
            "id", "username", "first_name", "last_name", "email", "is_staff",
            "groups", "is_valid", "date_joined", "last_login",
        )


class OwnProfileSerializer(serializers.ModelSerializer):
    """Validate the contact details an internal user can change on their own account."""

    class Meta:
        model = User
        fields = ("first_name", "last_name", "email")

    def validate(self, data):
        unknown = set(self.initial_data) - set(self.fields)
        if unknown:
            raise serializers.ValidationError({field: "This field cannot be changed here." for field in sorted(unknown)})
        if not data:
            raise serializers.ValidationError("Supply at least one profile field.")
        return data

    def update(self, instance, validated_data):
        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save(update_fields=tuple(validated_data))
        return instance


class UpdateUserSerializer(serializers.ModelSerializer):
    """Allow account managers to update profile fields and permitted status flags."""

    is_valid = serializers.BooleanField(source="is_active", required=False)

    class Meta:
        model = User
        fields = ("first_name", "last_name", "email", "is_valid", "is_staff")

    def validate(self, data):
        """Restrict staff changes and guard the editor's own administrative access."""
        actor = self.context["request"].user
        if data.get("is_staff", self.instance.is_staff) != self.instance.is_staff:
            if not actor.is_superuser or actor.pk == self.instance.pk:
                raise PermissionDenied("Only a superuser can change another user's staff status.")
        if data.get("is_active") is False:
            if actor.pk == self.instance.pk:
                raise serializers.ValidationError({"is_valid": "You cannot deactivate your own account."})
            if self.instance.is_active and not actor.is_superuser:
                raise PermissionDenied("Only superusers can deactivate accounts.")
        return data
