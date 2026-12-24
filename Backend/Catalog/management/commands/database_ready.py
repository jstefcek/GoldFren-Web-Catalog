import time

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import DatabaseError, connections

from Accounts.models import AccountImport
from goldfren.database import CATALOG_DB, CORE_DB


class Command(BaseCommand):
    help = "Check that both runtime database routes are usable."
    requires_system_checks = []

    def add_arguments(self, parser):
        parser.add_argument("--wait", type=float, default=0, help="Seconds to retry failed connections.")
        parser.add_argument("--installed", action="store_true", help="Require a completed production import.")

    def handle(self, *args, **options):
        deadline = time.monotonic() + options["wait"]
        while True:
            try:
                self.check_databases(options["installed"])
                return
            except DatabaseError:
                connections.close_all()
                if time.monotonic() >= deadline:
                    raise CommandError("The configured database route is unavailable.") from None
                time.sleep(2)

    def check_databases(self, installed):
        with connections[CORE_DB].cursor() as cursor:
            cursor.execute("SELECT id FROM auth_user LIMIT 0")
        with connections[CATALOG_DB].cursor() as cursor:
            cursor.execute("SELECT kod FROM c_sortiment LIMIT 0")
            if installed:
                cursor.execute("SELECT completed FROM catalog_import WHERE id = 1 AND source = 'snapshot'")
                if cursor.fetchone() != (1,):
                    raise CommandError("A completed production catalog snapshot is required.")
        if installed:
            if not AccountImport.objects.filter(pk=1).exists():
                raise CommandError("The production account and history import is required.")
            if not get_user_model().objects.filter(
                is_active=True, is_staff=True, is_superuser=True, groups__name="Internal"
            ).exclude(groups__name="External").exists():
                raise CommandError("An active Internal superuser is required.")
