"""Version 1 catalog seed and per-table import checkpoints."""
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import re

from django.core.management.base import CommandError
from django.db import transaction
import sqlparse

from Catalog.schema import REPOSITORY_TABLES, TABLES


def checkpoint(cursor, source, checksum):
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
def load_table(cursor, alias):
    with transaction.atomic(using=alias):
        yield
        cursor.execute("UPDATE catalog_import SET next_table = next_table + 1 WHERE id = 1")


def install_repository(connection, *, accept_snapshot=False):
    directory = Path(os.getenv("GOLDFREN_REPOSITORY_DATASET", "/goldfren-dataset"))
    if not directory.is_dir():
        directory = Path(__file__).resolve().parents[2] / "SQL"
    sections = (directory / "catalog.sql").read_bytes().split(b"\n-- Next catalog table\n")
    approved = json.loads(Path(__file__).with_name("repository-v1.json").read_text(encoding="utf-8"))
    manifest = [approved[table] for table in REPOSITORY_TABLES]
    if [hashlib.sha256(data).hexdigest() for data in sections] != manifest:
        raise CommandError("Repository catalog.sql checksum mismatch.")
    checksum = hashlib.sha256(json.dumps(manifest).encode()).hexdigest()

    with connection.cursor() as cursor:
        if accept_snapshot:
            cursor.execute("SELECT completed FROM catalog_import WHERE id = 1 AND source = 'snapshot'")
            snapshot = cursor.fetchone()
            if snapshot:
                if not snapshot[0]:
                    raise CommandError("Finish the interrupted snapshot import before startup.")
                return
        start, completed = checkpoint(cursor, "repository", checksum)
        if completed:
            return
        for index in range(start, len(REPOSITORY_TABLES)):
            table = REPOSITORY_TABLES[index]
            prefix = re.compile(rf"\AINSERT INTO (?:goldfren_data\.)?{table}\b", re.IGNORECASE)
            with load_table(cursor, connection.alias):
                for statement in sqlparse.split(sections[index].decode("utf-8")):
                    if not prefix.match(statement):
                        raise CommandError(f"{table}: unexpected statement in repository dataset.")
                    cursor.execute(prefix.sub(f"INSERT INTO `{table}`", statement, count=1))
        cursor.execute("UPDATE catalog_import SET completed = TRUE WHERE id = 1")
