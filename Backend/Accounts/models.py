from django.conf import settings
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
