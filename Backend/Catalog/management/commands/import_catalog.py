from contextlib import contextmanager
import hashlib
from itertools import islice
import json
import os
from pathlib import Path
import re

from django.core.management.base import BaseCommand, CommandError
from django.db import DatabaseError, connections, transaction
import sqlparse

from Accounts.models import AccountImport, LegacyIdentity
from Catalog.schema import DATASET, REPOSITORY_TABLES, TABLES, key_columns, table_columns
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
        if snapshot:
            manifest = self.load_snapshot(snapshot)
            tables = tuple(table for table in TABLES if table in manifest)
            source = "snapshot"
        else:
            directory = Path(os.getenv("GOLDFREN_REPOSITORY_DATASET", "/goldfren-dataset"))
            if not directory.is_dir():
                directory = Path(__file__).resolve().parents[4] / "SQL"
            files = [self.repository_file(directory, number) for number, _ in DATASET]
            approved = json.loads(
                (Path(__file__).resolve().parents[2] / "repository-v1.json").read_text(encoding="utf-8")
            )
            for path in files:
                if approved.get(path.name) != file_digest(path):
                    raise CommandError(f"{path.name}: repository v1 checksum mismatch.")
            manifest = [approved[path.name] for path in files]
            tables = REPOSITORY_TABLES
            source = "repository"
        checksum = hashlib.sha256(json.dumps(manifest, sort_keys=True).encode()).hexdigest()

        with database_lock(), connections[CATALOG_DB].cursor() as cursor:
            index, completed = self.checkpoint(cursor, source, checksum)
            if completed:
                self.stdout.write("This dataset was already installed.")
                return
            mapping = {}
            if snapshot:
                cursor.execute("SET SESSION information_schema_stats_expiry = 0")
                if not AccountImport.objects.filter(pk=1).exists():
                    raise CommandError("Install the approved account fixture and ownership mappings first.")
                mapping = dict(LegacyIdentity.objects.values_list("legacy_id", "user_id"))
            for table_index in range(index, len(tables)):
                table = tables[table_index]
                try:
                    if snapshot:
                        count = self.import_snapshot_table(cursor, table, snapshot, manifest[table], mapping)
                    else:
                        count = self.import_repository_table(cursor, table, files[table_index], manifest[table_index])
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

    def repository_file(self, directory, number):
        files = list(directory.glob(f"{number:03d}_*.sql"))
        if len(files) != 1:
            raise CommandError(f"Expected one repository dataset file for {number:03d}.")
        return files[0]

    def checkpoint(self, cursor, source, checksum):
        cursor.execute("SELECT source, checksum, next_table, completed FROM catalog_import WHERE id = 1")
        existing = cursor.fetchone()
        if existing:
            previous_source, previous_checksum, index, complete = existing
            if (previous_source, previous_checksum) != (source, checksum):
                raise CommandError("A different dataset is already recorded. Reconcile from a fresh restore.")
            return index, complete

        # A nonempty target may contain local changes or preexisting reference rows.
        for table in TABLES:
            cursor.execute(f"SELECT 1 FROM `{table}` LIMIT 1")
            if cursor.fetchone():
                raise CommandError(f"{table} already contains rows. Review the stable keys before importing.")
        cursor.execute(
            "INSERT INTO catalog_import (id, source, checksum, next_table) VALUES (1, %s, %s, 0)",
            (source, checksum),
        )
        return 0, False

    @contextmanager
    def load_table(self, cursor):
        with transaction.atomic(using=CATALOG_DB):
            yield
            cursor.execute("UPDATE catalog_import SET next_table = next_table + 1 WHERE id = 1")

    def import_repository_table(self, cursor, table, path, checksum):
        data = path.read_bytes()
        if hashlib.sha256(data).hexdigest() != checksum:
            raise CommandError(f"{table}: repository dataset changed during import.")
        prefix = re.compile(rf"\AINSERT INTO (?:goldfren_data\.)?{table}\b", re.IGNORECASE)
        count = 0
        with self.load_table(cursor):
            for statement in sqlparse.split(data.decode("utf-8")):
                if not prefix.match(statement):
                    raise CommandError(f"{table}: unexpected statement in repository dataset.")
                cursor.execute(prefix.sub(f"INSERT INTO `{table}`", statement, count=1))
                count += cursor.rowcount
        return count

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
            # 0005 makes this an explicitly supplied shared key.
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
        with self.load_table(cursor), (directory / f"{table}.jsonl").open("rb") as stream:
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
