from django.contrib import admin
from django.contrib.auth.admin import GroupAdmin, UserAdmin
from django.contrib.auth.models import Group, User


class SystemAccountAdmin:
    """Reserve Django's account and permission management for system administrators."""

    def has_module_permission(self, request, obj=None):
        """Check system administration access for account and group operations."""
        return request.user.is_active and request.user.is_superuser

    has_view_permission = has_module_permission
    has_add_permission = has_module_permission
    has_change_permission = has_module_permission
    has_delete_permission = has_module_permission


admin.site.unregister(User)
admin.site.unregister(Group)


@admin.register(User)
class SystemUserAdmin(SystemAccountAdmin, UserAdmin):
    """Manage system user roles, passwords and permissions."""

    def get_readonly_fields(self, request, obj=None):
        fields = super().get_readonly_fields(request, obj)
        if obj is not None and obj.pk == request.user.pk:
            return (*fields, "is_active")
        return fields


@admin.register(Group)
class SystemGroupAdmin(SystemAccountAdmin, GroupAdmin):
    """Manage system group membership permissions."""
