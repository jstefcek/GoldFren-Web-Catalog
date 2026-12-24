import os
from datetime import datetime, timedelta, timezone

from django.contrib.auth.models import Group, User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone as django_timezone
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework_simplejwt.serializers import TokenObtainSerializer
from rest_framework_simplejwt.tokens import AccessToken

from GoldFrenAPI.Authentication.Auth_Permissions import has_catalog_access
from goldfren.database import CORE_DB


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
        if group == "Internal":
            response["user"] = {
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
            }
        user.last_login = django_timezone.now()
        user.save(update_fields=["last_login"])
        return response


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
        if data.get("is_active") is False and actor.pk == self.instance.pk:
            raise serializers.ValidationError({"is_valid": "You cannot deactivate your own account."})
        return data
