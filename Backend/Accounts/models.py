from django.conf import settings
from django.contrib.auth.models import User
from django.core.serializers.json import DjangoJSONEncoder
from django.db import models
from django.utils import timezone


class AccountImport(models.Model):
    id = models.PositiveSmallIntegerField(primary_key=True, default=1, editable=False)
    checksum = models.CharField(max_length=64)

    class Meta:
        db_table = "accounts_accountimport"


class LegacyIdentity(models.Model):
    legacy_id = models.IntegerField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    placeholder = models.BooleanField(default=False)

    class Meta:
        db_table = "accounts_legacyidentity"


class CatalogAccount(User):
    """Define dashboard account permissions independently of Django admin permissions."""

    class Meta:
        proxy = True
        default_permissions = ()
        permissions = (
            ("view_catalog_accounts", "Can view and export catalog accounts"),
            ("add_catalog_accounts", "Can add catalog accounts"),
            ("change_catalog_accounts", "Can change catalog accounts"),
            ("view_catalog_audit", "Can view other catalog users' activity"),
        )


class AccountSignIn(models.Model):
    """Keep the latest successful catalog sign-ins for an internal account."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    signed_in_at = models.DateTimeField()
    ip_address = models.GenericIPAddressField(null=True, blank=True, unpack_ipv4=True)

    class Meta:
        db_table = "accounts_signin"
        ordering = ["-signed_in_at", "-pk"]
        indexes = [models.Index(fields=["user", "-signed_in_at", "-id"], name="accounts_signin_recent")]


class AuditEvent(models.Model):
    """Share the event format across the account and catalog databases."""

    actor_id = models.PositiveIntegerField()
    occurred_at = models.DateTimeField(default=timezone.now)
    action = models.CharField(max_length=32)
    resource = models.CharField(max_length=24, blank=True)
    record_id = models.PositiveIntegerField(null=True)
    record_label = models.CharField(max_length=255, blank=True)
    details = models.JSONField(default=dict, encoder=DjangoJSONEncoder)

    class Meta:
        abstract = True
        indexes = [
            models.Index(fields=["actor_id", "-occurred_at", "-id"], name="%(app_label)s_audit_actor_time"),
            models.Index(fields=["-occurred_at", "-id"], name="%(app_label)s_audit_time"),
        ]


class AccountAuditEvent(AuditEvent):
    """Store activity committed with account changes on the core database."""

    class Meta(AuditEvent.Meta):
        db_table = "accounts_audit_event"
