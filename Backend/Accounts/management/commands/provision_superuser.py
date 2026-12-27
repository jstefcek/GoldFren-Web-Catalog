import getpass
from pathlib import Path

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import connections, transaction
from django.db.models import Max

from Accounts.models import LegacyIdentity
from Catalog.schema import historical_ids
from Catalog.snapshots import next_id
from goldfren.database import CATALOG_DB, CORE_DB, database_lock


class Command(BaseCommand):
    help = "Create a new Internal superuser after resolving all existing catalog owner IDs."

    def add_arguments(self, parser):
        parser.add_argument("username")
        parser.add_argument("--email", default="")
        parser.add_argument("--password-file", type=Path)

    def handle(self, *args, **options):
        users = get_user_model()
        with database_lock(), transaction.atomic(using=CORE_DB):
            existing = users.objects.filter(username=options["username"]).first()
            if existing:
                if existing.is_superuser and existing.is_staff and existing.is_active and (
                    set(existing.groups.values_list("name", flat=True)) == {"Internal"}
                ):
                    self.stdout.write("The Internal superuser already exists.")
                    return
                raise CommandError("That username already belongs to an account with different access.")

            resolved = set(LegacyIdentity.objects.values_list("user_id", flat=True))
            with connections[CATALOG_DB].cursor() as cursor:
                cursor.execute("SELECT source FROM catalog_import WHERE id = 1 AND completed = TRUE")
                repository_install = cursor.fetchone() == ("repository",)
            # Repository rows retain their historical editor IDs. Start human
            # accounts above that range even when no legacy users were imported.
            catalog_ids = set(historical_ids())
            unresolved = catalog_ids - resolved
            if unresolved and not repository_install:
                raise CommandError(f"Resolve catalog ownership before creating a superuser: {sorted(unresolved)}")

            password_path = options["password_file"]
            if password_path:
                password = password_path.read_text().rstrip("\r\n")
            else:
                password = getpass.getpass("Password: ")
                if password != getpass.getpass("Password (again): "):
                    raise CommandError("Passwords differ.")
            with connections[CORE_DB].cursor() as cursor:
                cursor.execute("SET SESSION information_schema_stats_expiry = 0")
                next_user_id = next_id(cursor, "auth_user")
            reserved = LegacyIdentity.objects.aggregate(Max("legacy_id"))["legacy_id__max"] or 0
            user = users(
                pk=max(next_user_id, reserved + 1, max(catalog_ids, default=0) + 1), username=options["username"],
                email=options["email"], is_staff=True, is_superuser=True,
            )
            try:
                user.full_clean(exclude=["password"])
                validate_password(password, user)
            except ValidationError as error:
                raise CommandError(" ".join(error.messages)) from None
            user.set_password(password)
            user.save(force_insert=True)
            user.groups.add(Group.objects.get(name="Internal"))
        self.stdout.write(self.style.SUCCESS("Internal superuser created."))
