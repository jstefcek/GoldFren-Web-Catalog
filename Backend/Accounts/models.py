from django.conf import settings
from django.contrib.auth.models import User
from django.db import models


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
        )


class AccountSignIn(models.Model):
    """Keep the latest successful catalog sign-ins for an internal account."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    signed_in_at = models.DateTimeField()

    class Meta:
        db_table = "accounts_signin"
        ordering = ["-signed_in_at", "-pk"]
        indexes = [models.Index(fields=["user", "-signed_in_at", "-id"], name="accounts_signin_recent")]
