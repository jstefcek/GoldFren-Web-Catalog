from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import connections
from django.db.migrations.executor import MigrationExecutor

from Catalog.schema import validate_schema
from goldfren.database import CATALOG_DB, CORE_DB, database_lock


class Command(BaseCommand):
    help = "Apply and verify both Django migration histories under a direct MySQL deployment lock."

    def handle(self, *args, **options):
        with database_lock():
            for alias in (CORE_DB, CATALOG_DB):
                self.stdout.write(f"Migrating {alias}")
                call_command("migrate", database=alias, interactive=False, verbosity=options["verbosity"])
                executor = MigrationExecutor(connections[alias])
                if executor.migration_plan(executor.loader.graph.leaf_nodes()):
                    raise CommandError(f"Unapplied migrations on {alias}")
            validate_schema()
        self.stdout.write(self.style.SUCCESS("Both database schemas validated."))
