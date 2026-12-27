from datetime import datetime
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import patch

from django.test import SimpleTestCase

from Catalog.snapshots import encode_row
from Components.MySQL import fetch_records
from GoldFrenAPI.Services.Service_utils import get_records, insert_record
from goldfren.database import DatabaseRouter


class DatabaseRoutingTests(SimpleTestCase):
    def test_run_sql_and_account_migrations_stay_on_their_aliases(self):
        router = DatabaseRouter()
        for app in ("Accounts", "auth", "admin", "contenttypes", "sessions"):
            self.assertTrue(router.allow_migrate("default", app))
            self.assertFalse(router.allow_migrate("catalog", app))
        self.assertTrue(router.allow_migrate("catalog", "Catalog"))
        self.assertFalse(router.allow_migrate("default", "Catalog"))

    def test_catalog_and_core_models_cannot_be_related(self):
        router = DatabaseRouter()
        catalog = SimpleNamespace(_meta=SimpleNamespace(app_label="Catalog"))
        account = SimpleNamespace(_meta=SimpleNamespace(app_label="auth"))
        self.assertEqual(router.db_for_write(catalog), "catalog")
        self.assertEqual(router.db_for_read(account), "default")
        self.assertFalse(router.allow_relation(account, catalog))


class CatalogCursorTests(SimpleTestCase):
    def test_dictionary_results_preserve_the_driver_values(self):
        values = (Decimal("120.25"), datetime(2026, 12, 24), None)
        cursor = SimpleNamespace(
            description=[("diameter",), ("updated",), ("image",)],
            fetchall=lambda: (values,),
        )
        self.assertEqual(fetch_records(cursor), (dict(zip(("diameter", "updated", "image"), values)),))
        self.assertEqual(encode_row(values), b'["120.25","2026-12-24 00:00:00",null]\n')

    @patch("GoldFrenAPI.Services.Service_utils.catalog_cursor")
    def test_query_parameters_and_pagination_are_bound(self, cursor_context):
        cursor = cursor_context.return_value.__enter__.return_value
        cursor.description = [("kod",)]
        cursor.fetchall.return_value = ((37,),)
        self.assertEqual(get_records("SELECT kod FROM d_vozidlo WHERE typ = %s", ("A",), 10, 2), ({"kod": 37},))
        cursor.execute.assert_called_once_with(
            "SELECT kod FROM d_vozidlo WHERE typ = %s LIMIT %s OFFSET %s", ("A", 10, 10),
        )
        cursor_context.return_value.__exit__.assert_called_once()

    @patch("GoldFrenAPI.Services.Service_utils.catalog_cursor")
    @patch("GoldFrenAPI.Services.Service_utils.invalidate_catalog_on_commit")
    def test_insert_returns_the_id_from_the_same_cursor(self, invalidate_cache, cursor_context):
        cursor = cursor_context.return_value.__enter__.return_value
        cursor.lastrowid = 37
        self.assertEqual(insert_record("INSERT INTO d_vyrobce (nazev) VALUES (%s)", ("Výrobce",), True), 37)
        cursor.execute.assert_called_once_with("INSERT INTO d_vyrobce (nazev) VALUES (%s)", ("Výrobce",))
        cursor_context.return_value.__exit__.assert_called_once()
        invalidate_cache.assert_called_once()


class AdapterAttachmentTests(SimpleTestCase):
    def setUp(self):
        self.adapter = dict.fromkeys(
            ("kategorie", "obrazek", "vektor", "cislo_dilu", "typ", "prumer", "popis",
             "poznamka", "publikovat", "aktualizoval", "typ_uchyceni", "roztec_brzdic"),
        )
        self.adapter["typ_uchyceni"] = "Radial"

    @patch("GoldFrenAPI.Services.Adapter_Service.transaction")
    @patch("GoldFrenAPI.Services.Adapter_Service.insert_record", return_value=123)
    @patch("GoldFrenAPI.Services.Adapter_Service.execute_update", return_value=True)
    def test_attachment_uses_its_parents_generated_id(self, write_attachment, insert_adapter, transaction):
        from GoldFrenAPI.Services.Adapter_Service import create_adapter

        self.assertEqual(create_adapter(self.adapter), 123)
        transaction.atomic.assert_called_once_with(using="catalog")
        self.assertEqual(write_attachment.call_args.args[1], (123, "Radial", None))

    @patch("GoldFrenAPI.Services.Adapter_Service.transaction")
    @patch("GoldFrenAPI.Services.Adapter_Service.insert_record", return_value=123)
    @patch("GoldFrenAPI.Services.Adapter_Service.execute_update", return_value=None)
    def test_attachment_error_rolls_back_the_adapter(self, write_attachment, insert_adapter, transaction):
        from GoldFrenAPI.Services.Adapter_Service import create_adapter

        self.assertIsNone(create_adapter(self.adapter))
        transaction.set_rollback.assert_called_once_with(True, using="catalog")


class FrontDiscRepairTests(SimpleTestCase):
    @patch("Catalog.management.commands.clear_missing_219_003f_vector.database_lock")
    @patch("Catalog.management.commands.clear_missing_219_003f_vector.transaction")
    @patch("Catalog.management.commands.clear_missing_219_003f_vector.connections")
    def test_repair_does_not_overwrite_a_replacement_vector(self, connections, transaction, lock):
        from django.core.management.base import CommandError

        from Catalog.management.commands.clear_missing_219_003f_vector import Command

        cursor = connections.__getitem__.return_value.cursor.return_value.__enter__.return_value
        cursor.fetchone.side_effect = [(1,), ("219-003F", "replacement.svg")]

        with self.assertRaisesMessage(CommandError, "assigned vector has changed"):
            Command().handle()

        self.assertEqual(cursor.execute.call_count, 2)


class RuntimeAccountTests(SimpleTestCase):
    @patch.dict("os.environ", {"GOLDFREN_MIGRATION": "0", "GOLDFREN_MYSQL_HOST": "runtime-mysql"})
    def test_both_runtime_aliases_use_the_data_account(self):
        from goldfren.database import databases

        configured = databases()
        self.assertEqual(configured["default"]["NAME"], "goldfren_core")
        self.assertEqual(configured["catalog"]["NAME"], "goldfren_data")
        for database in configured.values():
            self.assertEqual(database["USER"], "goldfren_data")
            self.assertEqual(database["HOST"], "runtime-mysql")
            self.assertEqual(database["ENGINE"], "dj_db_conn_pool.backends.mysql")
            self.assertEqual(database["CONN_MAX_AGE"], 0)

    @patch.dict("os.environ", {
        "GOLDFREN_MIGRATION": "1",
        "GOLDFREN_MYSQL_HOST": "goldfren_mysql",
    })
    def test_migrations_use_the_migration_account_and_direct_route(self):
        from goldfren.database import databases

        for database in databases().values():
            self.assertEqual(database["USER"], "goldfren_migration")
            self.assertEqual(database["HOST"], "goldfren_mysql")
            self.assertEqual(database["ENGINE"], "django.db.backends.mysql")
