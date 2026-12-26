import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory

from django.core.management.base import BaseCommand, CommandError
from django.db import connections, transaction

from Catalog.schema import CATALOG_METADATA_TABLES, REPOSITORY_TABLES, TABLES
from Catalog.snapshots import table_snapshot
from goldfren.database import CATALOG_DB


class Command(BaseCommand):
    help = "Export an audited, data-only snapshot from a local catalog or a frozen legacy restore."

    def add_arguments(self, parser):
        parser.add_argument("directory", type=Path)
        parser.add_argument("--legacy-host")
        parser.add_argument("--legacy-port", default="3306")
        parser.add_argument("--legacy-user")
        parser.add_argument("--legacy-password-file", type=Path)

    def handle(self, *args, **options):
        destination = options["directory"]
        connection = connections[CATALOG_DB]
        if options["legacy_host"]:
            if not options["legacy_user"] or not options["legacy_password_file"]:
                raise CommandError("A legacy read-only user and password file are required.")
            settings = connection.settings_dict.copy()
            settings.update(
                HOST=options["legacy_host"], PORT=options["legacy_port"],
                USER=options["legacy_user"], PASSWORD=options["legacy_password_file"].read_text().rstrip("\r\n"),
            )
            legacy_alias = "catalog_snapshot_source"
            connections.databases[legacy_alias] = settings
            connection = connections[legacy_alias]
        if destination.exists() or destination.is_symlink():
            raise CommandError("Choose a new directory for the catalog snapshot.")
        old_umask = os.umask(0o077)
        try:
            with TemporaryDirectory(prefix=".catalog-", dir=destination.parent) as temporary:
                working = Path(temporary)
                manifest = {"format": 1, "tables": {}}
                with connection.cursor() as cursor:
                    cursor.execute("SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ")
                    cursor.execute("SET SESSION information_schema_stats_expiry = 0")
                    cursor.execute("SET SESSION time_zone = '+00:00'")
                with transaction.atomic(using=connection.alias), connection.cursor() as cursor:
                    cursor.execute("SHOW FULL TABLES WHERE Table_type = 'BASE TABLE'")
                    source_tables = {row[0] for row in cursor.fetchall()}
                    extra = source_tables - set(TABLES) - CATALOG_METADATA_TABLES
                    missing = set(REPOSITORY_TABLES) - source_tables
                    if extra or missing:
                        raise CommandError(
                            f"Reconcile source tables before export. Extra: {sorted(extra)}. "
                            f"Missing: {sorted(missing)}."
                        )
                    for table in (name for name in TABLES if name in source_tables):
                        with (working / f"{table}.jsonl").open("xb") as output:
                            manifest["tables"][table] = table_snapshot(cursor, table, output)
                (working / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
                working.rename(destination)
        finally:
            os.umask(old_umask)
            connection.close()
        self.stdout.write(f"Exported {len(manifest['tables'])} catalog tables.")
