from pathlib import Path
import re

from django.core.management.base import CommandError
from django.db import connections

from goldfren.database import CATALOG_DB, CORE_DB

# Table order in the repository seed, with referenced tables first.
REPOSITORY_TABLES = (
    "c_sortiment", "c_kategorie", "c_desticka_cast", "c_desticka_typ",
    "c_kotouc_typ", "c_pozice", "c_subkategorie", "c_view_config",
    "d_adapter", "d_brzdice", "d_desticka", "d_kotouce",
    "d_adapter_attachment", "d_prislusenstvi", "d_pumpa", "d_hadicka",
    "d_vyrobce", "d_vozidlo", "c_vozidlo_adapter", "c_vozidlo_prislusenstvi",
    "c_vozidlo_kotouc", "c_vozidlo_brzdic", "c_vozidlo_desticka", "c_vozidlo_hadicka",
    "c_vozidlo_pumpa", "c_kotouc_varianta",
)
HOSE_DETAIL_TABLES = ("d_hadicka_prislusenstvi", "d_hadicka_trubicka")
TABLES = REPOSITORY_TABLES + HOSE_DETAIL_TABLES
CATALOG_METADATA_TABLES = {"django_migrations", "catalog_import", "catalog_audit_event"}
SQL_DIR = Path(__file__).parent / "migrations" / "sql"
CORE_TABLES = {
    "django_migrations", "django_content_type", "django_admin_log", "django_session",
    "auth_permission", "auth_group", "auth_group_permissions", "auth_user",
    "auth_user_groups", "auth_user_user_permissions", "accounts_accountimport",
    "accounts_legacyidentity", "accounts_signin", "accounts_audit_event",
}


def table_columns(cursor, table):
    cursor.execute(f"SHOW COLUMNS FROM `{table}`")
    return [row[0] for row in cursor.fetchall()]


def key_columns(cursor, table):
    cursor.execute(f"SHOW INDEX FROM `{table}` WHERE Key_name = 'PRIMARY'")
    return [row[4] for row in sorted(cursor.fetchall(), key=lambda row: row[3])]


def validate_schema():
    definitions = (SQL_DIR / "initial.sql").read_text(encoding="utf-8")
    views = set(re.findall(r"^CREATE SQL SECURITY INVOKER VIEW (\w+)", definitions, re.MULTILINE))
    expected = {
        CORE_DB: (CORE_TABLES, set()),
        CATALOG_DB: (set(TABLES) | CATALOG_METADATA_TABLES, views),
    }
    for alias, (expected_tables, expected_views) in expected.items():
        with connections[alias].cursor() as cursor:
            cursor.execute("SHOW FULL TABLES")
            objects = dict(cursor.fetchall())
            tables = {name for name, kind in objects.items() if kind == "BASE TABLE"}
            actual_views = {name for name, kind in objects.items() if kind == "VIEW"}
            if tables != expected_tables or actual_views != expected_views:
                raise CommandError(
                    f"{alias} schema mismatch. Missing: {sorted((expected_tables - tables) | (expected_views - actual_views))}. "
                    f"Unexpected: {sorted((tables - expected_tables) | (actual_views - expected_views))}."
                )
            for view in sorted(expected_views):
                cursor.execute(f"SELECT * FROM `{view}` LIMIT 0")
            if alias == CATALOG_DB:
                expected_keys = set(re.findall(r"CONSTRAINT `([^`]+)` FOREIGN KEY", definitions))
                cursor.execute(
                    "SELECT CONSTRAINT_NAME FROM information_schema.REFERENTIAL_CONSTRAINTS "
                    "WHERE CONSTRAINT_SCHEMA = DATABASE()"
                )
                if {row[0] for row in cursor.fetchall()} != expected_keys:
                    raise CommandError("Catalog foreign keys differ from the versioned schema.")


def historical_ids():
    with connections[CATALOG_DB].cursor() as cursor:
        for table in TABLES:
            for column in set(table_columns(cursor, table)) & {"vytvoril", "aktualizoval"}:
                cursor.execute(f"SELECT DISTINCT `{column}` FROM `{table}` WHERE `{column}` IS NOT NULL")
                yield from (row[0] for row in cursor.fetchall())
