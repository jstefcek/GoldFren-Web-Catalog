from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import BasePermission


def has_catalog_access(user):
    """Check whether the user has access to catalog administration."""
    return bool(
        user and user.is_authenticated and user.is_active
        and (user.is_superuser or user.groups.filter(name="Internal").exists())
    )


def include_unpublished(request):
    """Read the publication filter and require internal access for unpublished records."""
    value = request.query_params.get("states", "false").strip().lower()
    if value in ("false", "0", ""):
        return False
    if value not in ("true", "1"):
        raise ValidationError({"states": "Expected true or false."})
    if not has_catalog_access(request.user):
        raise PermissionDenied("Unpublished catalog records require internal access.")
    return True


class IsInternalUser(BasePermission):
    """
    Allows access to active Internal users and superusers.
    """
    def has_permission(self, request, view):
        """Check the caller's catalog administration access."""
        return has_catalog_access(request.user)


def has_account_permission(user, action):
    """Check the explicit Django permission for the requested account operation."""
    return has_catalog_access(user) and user.has_perm(f"Accounts.{action}_catalog_accounts")


class CanViewUsers(BasePermission):
    """Allow account reads for users with the Django view permission."""

    def has_permission(self, request, view):
        """Check account read access before returning user details."""
        return has_account_permission(request.user, "view")


def can_view_user_audit(user):
    """Require account access and explicit permission to read another user's activity."""
    return has_account_permission(user, "view") and user.has_perm("Accounts.view_catalog_audit")


class CanViewUserAudit(BasePermission):
    def has_permission(self, request, view):
        return can_view_user_audit(request.user)


class CanAddUsers(BasePermission):
    """Allow account creation for users with the Django add permission."""

    def has_permission(self, request, view):
        """Check account creation access before validating the request."""
        return has_account_permission(request.user, "add")


class CanAccessUser(BasePermission):
    """Check account read and update permissions independently."""

    def has_permission(self, request, view):
        """Select the permission required for the account request method."""
        action = "view" if request.method in ("GET", "HEAD", "OPTIONS") else "change"
        return has_account_permission(request.user, action)

    def has_object_permission(self, request, view, user):
        """Protect privileged accounts from edits by delegated account managers."""
        if request.method in ("GET", "HEAD", "OPTIONS") or request.user.is_superuser:
            return True
        if user.is_superuser or user.is_staff or user.user_permissions.exists():
            return False
        return not user.groups.filter(permissions__isnull=False).exists()


class IsExternalUser(BasePermission):
    """
    Allows access only to users in the 'External' group.
    """
    def has_permission(self, request, view):
        return (
            request.user and 
            request.user.is_authenticated and 
            request.user.groups.filter(name='External').exists()
        )
