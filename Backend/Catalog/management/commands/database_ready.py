import time

from django.core.management.base import BaseCommand, CommandError
from django.db import DatabaseError, connections

from goldfren.database import CATALOG_DB, check_runtime_databases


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
        check_runtime_databases()
        if installed:
            with connections[CATALOG_DB].cursor() as cursor:
                cursor.execute("SELECT completed FROM catalog_import WHERE id = 1 AND source IN ('repository', 'snapshot')")
                if cursor.fetchone() != (1,):
                    raise CommandError("A completed catalog installation is required.")
