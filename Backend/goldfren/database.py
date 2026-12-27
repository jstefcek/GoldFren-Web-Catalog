from contextlib import contextmanager
import os
from pathlib import Path

from django.core.management.base import CommandError
from django.db import connections

CORE_DB = "default"
CATALOG_DB = "catalog"
DATABASE_LOCK = "goldfren:v2:deployment"


def check_runtime_databases():
    with connections[CORE_DB].cursor() as cursor:
        cursor.execute("SELECT id FROM auth_user LIMIT 0")
    with connections[CATALOG_DB].cursor() as cursor:
        cursor.execute("SELECT kod FROM c_sortiment LIMIT 0")


def password(name):
    prefix = f"GOLDFREN_MYSQL_{name.upper()}"
    path = Path(os.getenv(f"{prefix}_FILE", f"/run/secrets/mysql_{name}"))
    return path.read_text().rstrip("\r\n") if path.is_file() else os.getenv(f"{prefix}_PASSWORD", "")


def databases():
    migration_job = os.getenv("GOLDFREN_MIGRATION") == "1"
    role = "migration" if migration_job else "data"
    backend = {"ENGINE": "django.db.backends.mysql"} if migration_job else {
        "ENGINE": "dj_db_conn_pool.backends.mysql",
        "POOL_OPTIONS": {"POOL_SIZE": 4, "MAX_OVERFLOW": 0, "RECYCLE": 240, "PRE_PING": True},
    }
    ca = os.getenv("GOLDFREN_DB_SSL_CA")
    options = {
        "charset": "utf8mb4",
        "connect_timeout": 5,
        "ssl_mode": "VERIFY_IDENTITY" if ca else "REQUIRED",
    }
    if ca:
        options["ssl"] = {"ca": ca}

    return {
        alias: {
            **backend,
            "NAME": name,
            "HOST": os.getenv("GOLDFREN_MYSQL_HOST", "goldfren_mysql"),
            "PORT": os.getenv("GOLDFREN_MYSQL_PORT", "3306"),
            "USER": f"goldfren_{role}",
            "PASSWORD": password(role),
            "CONN_MAX_AGE": 0,
            "OPTIONS": options.copy(),
        }
        for alias, name in (
            (CORE_DB, "goldfren_core"),
            (CATALOG_DB, "goldfren_data"),
        )
    }


class DatabaseRouter:
    @staticmethod
    def alias(app_label):
        return CATALOG_DB if app_label == "Catalog" else CORE_DB

    def db_for_read(self, model, **hints):
        return self.alias(model._meta.app_label)

    db_for_write = db_for_read

    def allow_relation(self, obj1, obj2, **hints):
        return self.alias(obj1._meta.app_label) == self.alias(obj2._meta.app_label)

    def allow_migrate(self, db, app_label, model_name=None, **hints):
        return db == self.alias(app_label)


@contextmanager
def database_lock():
    """Keep deployment locks on a dedicated direct MySQL session."""
    if connections[CORE_DB].settings_dict["USER"] != "goldfren_migration":
        raise CommandError("Run this command through the migration service.")
    lock_connection = connections[CORE_DB].copy(alias="deployment_lock")
    try:
        with lock_connection.cursor() as cursor:
            cursor.execute("SELECT GET_LOCK(%s, 0)", (DATABASE_LOCK,))
            if cursor.fetchone() != (1,):
                raise CommandError("Another GoldFren deployment operation holds the MySQL lock.")
            yield
    finally:
        lock_connection.close()
