import hashlib
from itertools import islice
import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import DatabaseError, connections

from Accounts.models import AccountImport, LegacyIdentity
from Catalog.schema import REPOSITORY_TABLES, TABLES, key_columns, table_columns
from Catalog.seed_v1 import checkpoint, install_repository, load_table
from Catalog.snapshots import BATCH_SIZE, encode_row, file_digest, next_id, table_snapshot
from goldfren.database import CATALOG_DB, database_lock


class Command(BaseCommand):
    help = "Explicitly install one catalog dataset with resumable, table-level checkpoints."

    def add_arguments(self, parser):
        mode = parser.add_mutually_exclusive_group(required=True)
        mode.add_argument("--repository", action="store_true")
        mode.add_argument("--snapshot", type=Path)

    def handle(self, *args, **options):
        snapshot = options["snapshot"]
        if options["repository"]:
            with database_lock():
                install_repository(connections[CATALOG_DB])
            self.stdout.write("Repository catalog installed.")
            return

        manifest = self.load_snapshot(snapshot)
        tables = tuple(table for table in TABLES if table in manifest)
        checksum = hashlib.sha256(json.dumps(manifest, sort_keys=True).encode()).hexdigest()
        with database_lock(), connections[CATALOG_DB].cursor() as cursor:
            index, completed = checkpoint(cursor, "snapshot", checksum)
            if completed:
                self.stdout.write("This dataset was already installed.")
                return
            cursor.execute("SET SESSION information_schema_stats_expiry = 0")
            if not AccountImport.objects.filter(pk=1).exists():
                raise CommandError("Install the approved account fixture and ownership mappings first.")
            mapping = dict(LegacyIdentity.objects.values_list("legacy_id", "user_id"))
            for table in tables[index:]:
                try:
                    count = self.import_snapshot_table(cursor, table, snapshot, manifest[table], mapping)
                    self.stdout.write(f"{table}: {count} rows")
                except DatabaseError as error:
                    code = error.args[0] if error.args and isinstance(error.args[0], int) else "unknown"
                    raise CommandError(f"{table}: MySQL error {code}. The failed table can be retried.") from None
            cursor.execute("UPDATE catalog_import SET completed = TRUE WHERE id = 1")
        self.stdout.write(self.style.SUCCESS("Catalog installation complete."))

    def load_snapshot(self, directory):
        try:
            manifest = json.loads((directory / "manifest.json").read_text(encoding="utf-8"))
            tables = set(manifest["tables"])
            if manifest["format"] != 1 or not set(REPOSITORY_TABLES) <= tables <= set(TABLES):
                raise ValueError
            for table, entry in manifest["tables"].items():
                if entry["sha256"] != file_digest(directory / f"{table}.jsonl"):
                    raise CommandError(f"{table}: snapshot checksum mismatch.")
            return manifest["tables"]
        except (OSError, KeyError, TypeError, ValueError):
            raise CommandError("Provide a complete version 1 catalog snapshot.") from None

    def import_snapshot_table(self, cursor, table, directory, entry, mapping):
        columns = table_columns(cursor, table)
        if "is_new" not in entry["columns"]:
            # Pre-news snapshots use the database default and verify only their source columns.
            columns = [column for column in columns if column != "is_new"]
        if entry["columns"] != columns or entry["keys"] != key_columns(cursor, table):
            raise CommandError(f"{table}: column or primary-key mismatch. Reconcile the source schema.")
        auto_increment = entry["next_id"]
        if auto_increment is not None and (type(auto_increment) is not int or auto_increment < 1):
            raise CommandError(f"{table}: invalid source auto-increment.")
        if table == "d_adapter_attachment":
            # The attachment shares its parent’s explicitly supplied key.
            auto_increment = None
        target_next_id = next_id(cursor, table)
        if (target_next_id is None) != (auto_increment is None):
            raise CommandError(f"{table}: source and target disagree on auto-increment.")
        if auto_increment is not None:
            # This DDL is intentionally outside the row transaction. Repeating it is safe.
            cursor.execute(f"ALTER TABLE `{table}` AUTO_INCREMENT = %s", (auto_increment,))
        column_sql = ", ".join(f"`{column}`" for column in columns)
        placeholders = ", ".join(["%s"] * len(columns))
        insert = f"INSERT INTO `{table}` ({column_sql}) VALUES ({placeholders})"
        owners = [index for index, column in enumerate(columns) if column in {"vytvoril", "aktualizoval"}]
        source_digest = hashlib.sha256()
        expected_digest = hashlib.sha256()
        count = 0
        with load_table(cursor, CATALOG_DB), (directory / f"{table}.jsonl").open("rb") as stream:
            while batch := list(islice(stream, BATCH_SIZE)):
                records = []
                for line in batch:
                    source_digest.update(line)
                    row = json.loads(line)
                    for index in owners:
                        if row[index] is None:
                            continue
                        if row[index] not in mapping:
                            raise CommandError(f"{table}: no approved mapping for legacy identity {row[index]}.")
                        row[index] = mapping[row[index]]
                    expected_digest.update(encode_row(row))
                    records.append(row)
                cursor.executemany(insert, records)
                count += len(records)
            actual = table_snapshot(cursor, table, columns=columns)
            if (
                count != entry["count"] or count != actual["count"]
                or source_digest.hexdigest() != entry["sha256"]
                or expected_digest.hexdigest() != actual["sha256"]
                or actual["next_id"] != auto_increment
            ):
                raise CommandError(f"{table}: imported rows or next ID differ from the approved snapshot.")
        return count
