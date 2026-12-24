import hashlib
import json
from pathlib import Path

from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import identify_hasher, is_password_usable
from django.contrib.auth.models import Group, Permission
from django.contrib.contenttypes.models import ContentType
from django.core.management.base import BaseCommand, CommandError
from django.db import IntegrityError, transaction

from Accounts.models import AccountImport, LegacyIdentity
from goldfren.database import CORE_DB, database_lock

USER_FIELDS = {
    "username", "password", "first_name", "last_name", "email",
    "is_active", "is_staff", "is_superuser", "last_login", "date_joined",
}
FIXTURE_MODELS = {"auth.group", "auth.user", "admin.logentry"}


class Command(BaseCommand):
    help = "Import an approved natural-foreign-key Django account and admin history fixture."

    def add_arguments(self, parser):
        parser.add_argument("fixture", type=Path)
        parser.add_argument("--ownership", type=Path, required=True)

    def handle(self, *args, **options):
        try:
            fixture_bytes = options["fixture"].read_bytes()
            ownership_bytes = options["ownership"].read_bytes()
            fixture = json.loads(fixture_bytes)
            ownership = json.loads(ownership_bytes)
            self.validate_fixture(fixture, ownership)
        except (OSError, ValueError, TypeError, KeyError):
            raise CommandError("Expected an account fixture and an approved ownership mapping.") from None
        checksum = hashlib.sha256(fixture_bytes + b"\x00" + ownership_bytes).hexdigest()

        try:
            with database_lock(), transaction.atomic(using=CORE_DB):
                previous = AccountImport.objects.filter(pk=1).first()
                if previous:
                    if previous.checksum != checksum:
                        raise CommandError("A different account import is already recorded.")
                    self.stdout.write("This account fixture was already installed.")
                    return
                if get_user_model().objects.exists() or LogEntry.objects.exists():
                    raise CommandError("Import accounts and history into a fresh core database.")
                groups = [row for row in fixture if row["model"] == "auth.group"]
                users = [row for row in fixture if row["model"] == "auth.user"]
                log_entries = [row for row in fixture if row["model"] == "admin.logentry"]
                for row in groups:
                    self.import_group(row["fields"])
                for row in users:
                    self.import_user(row["pk"], row["fields"])
                self.import_ownership(users, ownership)
                for row in log_entries:
                    self.import_log_entry(row["pk"], row["fields"])
                AccountImport.objects.create(checksum=checksum)
        except (IntegrityError, KeyError, TypeError, ValueError, Group.DoesNotExist,
                ContentType.DoesNotExist, Permission.DoesNotExist):
            raise CommandError(
                "Account import rolled back. Review duplicate IDs, fixture fields, group names and natural permission keys."
            ) from None
        self.stdout.write(f"Imported {len(users)} accounts and {len(log_entries)} admin log entries.")

    def validate_fixture(self, fixture, ownership):
        if not isinstance(fixture, list) or not isinstance(ownership, dict):
            raise ValueError
        for row in fixture:
            if row["model"] not in FIXTURE_MODELS:
                raise ValueError
            if type(row["pk"]) is not int or row["pk"] <= 0 or not isinstance(row["fields"], dict):
                raise ValueError
        for old_id, replacement in ownership.items():
            if not old_id.isdecimal() or str(int(old_id)) != old_id or int(old_id) < 1:
                raise ValueError
            if replacement is not None and (type(replacement) is not int or replacement < 1):
                raise ValueError

    def permissions(self, keys):
        return [Permission.objects.get_by_natural_key(*key) for key in keys]

    def import_group(self, fields):
        group, _ = Group.objects.get_or_create(name=fields["name"])
        if group.permissions.exists():
            raise CommandError("A destination group already has permissions. Reconcile group access before importing.")
        group.permissions.set(self.permissions(fields["permissions"]))

    def import_user(self, pk, fields):
        values = {key: fields[key] for key in USER_FIELDS}
        if is_password_usable(values["password"]):
            identify_hasher(values["password"])
        user = get_user_model().objects.create(pk=pk, **values)
        user.groups.set(Group.objects.get_by_natural_key(*key) for key in fields["groups"])
        user.user_permissions.set(self.permissions(fields["user_permissions"]))

    def import_ownership(self, users, ownership):
        retained = {row["pk"] for row in users}
        historical = {user_id: user_id for user_id in retained}
        for old_id, target_id in ownership.items():
            old_id = int(old_id)
            if old_id in retained and target_id != old_id:
                raise CommandError(f"Retained user {old_id} must retain historical ownership.")
            if target_id is not None and target_id not in retained:
                raise CommandError(f"Replacement for legacy ID {old_id} is missing from the fixture.")
            historical[old_id] = target_id

        for old_id, target_id in historical.items():
            if target_id is None:
                get_user_model().objects.create_user(
                    pk=old_id, username=f"legacy-unresolved-{old_id}", is_active=False,
                )
            LegacyIdentity.objects.create(
                legacy_id=old_id, user_id=old_id if target_id is None else target_id,
                placeholder=target_id is None,
            )

    def import_log_entry(self, pk, fields):
        key = fields["content_type"]
        content_type = ContentType.objects.get_by_natural_key(*key) if key else None
        legacy_user = fields["user"]
        if isinstance(legacy_user, list) and len(legacy_user) == 1:
            User = get_user_model()
            try:
                user = User.objects.get_by_natural_key(*legacy_user)
            except User.DoesNotExist:
                raise CommandError(f"Admin log entry {pk} has no retained actor or numeric legacy ID.") from None
        else:
            mapping = LegacyIdentity.objects.filter(pk=legacy_user).first()
            if mapping is None:
                raise CommandError(f"Admin log entry {pk} has no approved historical owner.")
            user = mapping.user
        LogEntry.objects.create(
            pk=pk, user=user, content_type=content_type,
            **{name: fields[name] for name in (
                "action_time", "object_id", "object_repr", "action_flag", "change_message",
            )},
        )
