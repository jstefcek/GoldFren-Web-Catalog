import csv
import json
from datetime import timedelta
from io import StringIO
from urllib.parse import parse_qs, urlsplit
from xml.etree import ElementTree

from django.contrib.auth.models import Group, Permission, User
from django.db import IntegrityError
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from Accounts.models import AccountAuditEvent
from Catalog.models import CatalogAuditEvent
from Catalog.schema import TABLES
from Components.MySQL import catalog_cursor
from GoldFrenAPI.Services.Vozidla_Service import update_vozidlo_sortiment
from GoldFrenAPI.Services.catalog_cache import vehicle_assignments_cache_key
from goldfren.database import CATALOG_DB, CORE_DB


@override_settings(CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}})
class CatalogMySQLContracts(TestCase):
    """Exercise catalog contracts that depend on the migrated MySQL tables and views."""

    databases = {CATALOG_DB, CORE_DB}

    @classmethod
    def setUpTestData(cls):
        """Create a vehicle, pad assignments and disc variants in the test catalog."""
        with catalog_cursor() as cursor:
            # These contracts use a small fixture with stable IDs. The test
            # database first runs the real seed migration on an empty schema.
            cursor.execute("SELECT completed FROM catalog_import WHERE source = 'repository'")
            assert cursor.fetchone() == (1,)
            for table in reversed(TABLES):
                cursor.execute(f"DELETE FROM `{table}`")
            cursor.execute("INSERT INTO c_kategorie (kod, nazev) VALUES (1, 'Motocykl')")
            cursor.execute("INSERT INTO c_subkategorie (kod, kategorie) VALUES (1, 1)")
            cursor.execute("INSERT INTO d_vyrobce (kod, kategorie, nazev, publikovat) VALUES (1, 1, 'Test', 1)")
            cursor.execute("""INSERT INTO d_vozidlo (kod, typ, subkategorie, vyrobce, publikovat)
                              VALUES (1, 'A', 1, 1, 1), (2, 'B', 1, 1, 1), (3, 'C', 1, 1, 0)""")
            cursor.execute("INSERT INTO c_pozice (kod, nazev_eng) VALUES (1, 'Front'), (2, 'Rear'), (3, 'Hidden')")
            cursor.execute("INSERT INTO d_adapter (kod) VALUES (1), (2)")
            cursor.execute("""INSERT INTO c_vozidlo_adapter (vozidlo, adapter, pozice, aktualizoval, aktualizovano)
                              VALUES (1, 1, 1, 5, '2026-01-01 10:00:00')""")
            cursor.execute("""INSERT INTO d_desticka (kod, cislo_dilu, material, publikovat)
                              VALUES (1, 'A1', 'M', 1), (2, 'A2', 'M', 1)""")
            cursor.execute("""INSERT INTO c_vozidlo_desticka (vozidlo, desticka, pozice)
                              VALUES (1, 1, 1), (2, 1, 2), (3, 1, 3), (3, 2, 1)""")
            cursor.execute("""INSERT INTO d_kotouce (kod, cislo_dilu, od, kategorie, publikovat)
                              VALUES (1, 'D1', 120, 1, 1), (2, 'D1-1', 120, 1, 1), (3, 'D2', 120, 1, 0)""")
            cursor.execute("""INSERT INTO c_kotouc_varianta (varianta_kod, kotouc, varianta, publikovat)
                              VALUES (1, 1, 1, 1), (2, 1, 2, 0), (3, 3, 1, 1)""")

    def read_assignments(self):
        """Read the vehicle's assignments with their audit fields."""
        with catalog_cursor() as cursor:
            cursor.execute("""SELECT adapter, pozice, aktualizoval, aktualizovano
                              FROM c_vozidlo_adapter WHERE vozidlo = 1 ORDER BY adapter, pozice""")
            return cursor.fetchall()

    def test_assignment_failure_rolls_back_earlier_changes_and_preserves_audit_fields(self):
        """Force a failed insert after a delete and verify the original values and cache key."""
        original = self.read_assignments()
        cache_key = vehicle_assignments_cache_key(1)
        with self.captureOnCommitCallbacks(using=CATALOG_DB) as callbacks:
            with self.assertRaises(IntegrityError):
                update_vozidlo_sortiment(1, {
                    "adaptery": {
                        "DEL": [{"kod": 1, "pozice": 1}],
                        "INS": [{"kod": 2, "pozice": 1}, {"kod": 999, "pozice": 2}],
                    },
                }, 7)
        self.assertEqual(self.read_assignments(), original)
        self.assertEqual(vehicle_assignments_cache_key(1), cache_key)
        self.assertEqual(callbacks, [])
        self.assertFalse(CatalogAuditEvent.objects.filter(actor_id=7).exists())

    def test_assignment_success_updates_audit_fields_and_queues_cache_invalidation(self):
        """Verify the saved assignment and the callback that invalidates committed data."""
        before = vehicle_assignments_cache_key(1)
        with self.captureOnCommitCallbacks(using=CATALOG_DB, execute=True) as callbacks:
            self.assertTrue(update_vozidlo_sortiment(1, {
                "adaptery": {"DEL": [{"kod": 1, "pozice": 1}], "INS": [{"kod": 2, "pozice": 2}]},
            }, 7))
            self.assertEqual(vehicle_assignments_cache_key(1), before)
        assignments = self.read_assignments()
        self.assertEqual(len(assignments), 1)
        self.assertEqual(assignments[0][:3], (2, 2, 7))
        self.assertIsNotNone(assignments[0][3])
        self.assertEqual(len(callbacks), 1)
        self.assertNotEqual(vehicle_assignments_cache_key(1), before)
        audit = CatalogAuditEvent.objects.get(actor_id=7)
        self.assertEqual(audit.action, "assignments_updated")
        self.assertEqual(audit.record_id, 1)
        self.assertEqual(audit.details["assignments"]["adaptery"]["INS"], [{"kod": 2, "pozice": 2}])

    def test_activity_is_scoped_to_the_actor_and_pages_across_databases(self):
        """Check audit permissions and cursor boundaries when both databases have tied timestamps."""
        internal = Group.objects.get(name="Internal")
        actor = User.objects.create_user(username="audit-actor")
        reader = User.objects.create_user(username="audit-reader")
        for user in (actor, reader):
            user.groups.add(internal)
        permissions = Permission.objects.filter(content_type__app_label="Accounts", content_type__model="catalogaccount")
        reader.user_permissions.add(permissions.get(codename="view_catalog_accounts"))
        now = timezone.now()
        CatalogAuditEvent.objects.bulk_create([
            CatalogAuditEvent(actor_id=actor.pk, occurred_at=now, action="updated", record_id=index)
            for index in range(1, 23)
        ])
        AccountAuditEvent.objects.create(actor_id=actor.pk, occurred_at=now, action="signed_in")
        AccountAuditEvent.objects.create(actor_id=reader.pk, occurred_at=now, action="profile_updated")
        base = "/api/goldfren/v2/"
        admin_path = f"{base}users/{actor.pk}/audit/"
        client = APIClient()
        self.assertEqual(client.get(admin_path).status_code, 401)
        global_path = base + "audit/"
        self.assertEqual(client.get(global_path).status_code, 401)

        client.force_authenticate(reader)
        own = client.get(base + "auth/audit/", {"user_id": actor.pk}).json()["data"]
        self.assertEqual([event["action"] for event in own], ["profile_updated"])
        self.assertEqual(client.get(admin_path).status_code, 403)
        self.assertEqual(client.get(global_path).status_code, 403)

        reader.user_permissions.add(permissions.get(codename="view_catalog_audit"))
        client.force_authenticate(User.objects.get(pk=reader.pk))
        page = client.get(admin_path)
        self.assertEqual(page.status_code, 200)
        self.assertEqual(page["Cache-Control"], "no-store")
        first = page.json()
        self.assertEqual([event["record_id"] for event in first["data"]], list(range(22, 2, -1)))
        second = client.get(admin_path, {"cursor": first["next_cursor"]}).json()
        self.assertEqual([event["record_id"] for event in second["data"]], [2, 1, None])
        self.assertIsNone(second["next_cursor"])
        auth = client.get(admin_path, {"kind": "auth"}).json()["data"]
        self.assertEqual([event["action"] for event in auth], ["signed_in"])
        self.assertEqual(client.get(admin_path, {"cursor": "invalid"}).status_code, 400)
        global_first = client.get(global_path).json()
        self.assertEqual(len(global_first["data"]), 20)
        global_second = client.get(global_path, {"cursor": global_first["next_cursor"]}).json()
        self.assertEqual([event["actor_id"] for event in global_second["data"]], [actor.pk, actor.pk, reader.pk, actor.pk])
        self.assertIsNone(global_second["next_cursor"])

    def test_global_audit_combines_filters_and_keeps_deleted_actor_events(self):
        """Filter across event stores without requiring all actors to still exist."""
        admin = User.objects.create_superuser(username="global-audit-admin")
        editor = User.objects.create_user(username="cedar-editor", first_name="Mira", last_name="Cedar")
        deleted_actor_id = User.objects.create_user(username="former-editor").pk
        User.objects.filter(pk=deleted_actor_id).delete()
        now = timezone.now().replace(microsecond=0)
        part = dict(action="updated", resource="desticky", record_id=75, record_label="PAD-75")
        matching = CatalogAuditEvent.objects.create(
            actor_id=editor.pk, occurred_at=now, details={"changes": {"note": {"before": "Draft", "after": "Verified"}}}, **part,
        )
        CatalogAuditEvent.objects.create(actor_id=editor.pk, occurred_at=now - timedelta(days=1), **part)
        CatalogAuditEvent.objects.create(actor_id=deleted_actor_id, occurred_at=now, **part)
        AccountAuditEvent.objects.create(actor_id=editor.pk, occurred_at=now, action="signed_in")
        client = APIClient()
        client.force_authenticate(admin)
        path = "/api/goldfren/v2/audit/"
        filters = {
            "actor": "Mira Cedar", "kind": "catalog", "action": "updated", "resource": "desticky",
            "record_id": 75, "search": "verified", "from_at": now.isoformat(),
            "until_at": (now + timedelta(seconds=1)).isoformat(),
        }
        response = client.get(path, filters)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Cache-Control"], "no-store")
        event, = response.json()["data"]
        self.assertEqual(event["id"], matching.pk)
        self.assertEqual(event["actor"], {"username": "cedar-editor", "name": "Mira Cedar"})
        self.assertEqual(client.get(path, {**filters, "from_at": (now - timedelta(seconds=1)).isoformat(),
                                           "until_at": now.isoformat()}).json()["data"], [])
        self.assertEqual(client.get(path, {**filters, "record_id": 76}).json()["data"], [])
        self.assertEqual(client.get(path, {**filters, "search": "PAD-75"}).json()["data"][0]["id"], matching.pk)
        deleted, = client.get(path, {"actor": f"#{deleted_actor_id}"}).json()["data"]
        self.assertEqual(deleted["actor_id"], deleted_actor_id)
        self.assertIsNone(deleted["actor"])
        sign_in, = client.get(path, {"resource": "none"}).json()["data"]
        self.assertEqual(sign_in["action"], "signed_in")
        for invalid in ({"action": "unknown"}, {"record_id": 0}, {"from_at": "bad-date"},
                        {"from_at": now.isoformat(), "until_at": now.isoformat()}):
            self.assertEqual(client.get(path, invalid).status_code, 400)

    def test_discs_page_through_a_base_and_variant_with_tied_sort_values(self):
        """Verify distinct row IDs, filter preservation, publication, totals and bounds."""
        client = APIClient()
        path = "/api/goldfren/v2/kotouce/"
        first = client.get(path, {"search": "D1", "kategorie": 1, "ordering": "-od", "page_size": 1}).json()
        self.assertEqual(first["count"], 3)
        self.assertEqual(first["total_pages"], 3)
        self.assertEqual(first["data"][0]["row_id"], "disc:1")
        self.assertIsNone(first["previous"])
        next_url = urlsplit(first["next"])
        self.assertEqual(parse_qs(next_url.query)["search"], ["D1"])
        self.assertEqual(parse_qs(next_url.query)["kategorie"], ["1"])
        self.assertEqual(parse_qs(next_url.query)["ordering"], ["-od"])
        second = client.get(f"{next_url.path}?{next_url.query}").json()
        self.assertEqual(second["data"][0]["row_id"], "variant:1")
        self.assertEqual(second["data"][0]["cislo_dilu"], "D1-1")
        last_url = urlsplit(second["next"])
        last = client.get(f"{last_url.path}?{last_url.query}").json()
        self.assertEqual(last["data"][0]["row_id"], "disc:2")
        self.assertIsNone(last["next"])

        empty = client.get(path, {"search": "NOMATCH"}).json()
        self.assertEqual((empty["count"], empty["data"], empty["total_pages"]), (0, [], 0))
        for query in ({"ordering": "unknown"}, {"page_size": 101}, {"page": 2}):
            self.assertEqual(client.get(path, query).status_code, 400)

        legacy = client.get("/api/goldfren/internal/kotouce/", {"limit": 1}).json()
        self.assertEqual(legacy["count"], first["count"])

    def test_pad_count_groups_positions_and_excludes_unpublished_vehicles(self):
        """Count each matching pad once and omit positions from unpublished vehicles."""
        client = APIClient()
        path = "/api/goldfren/internal/desticky/filter"
        page = client.get(path, {"material": "M", "limit": 1}).json()
        self.assertEqual(page["count"], 1)
        self.assertEqual(page["data"][0]["pozice"], "Front, Rear")
        self.assertIsNone(page["next"])
        empty_page = client.get(path, {"material": "M", "limit": 1, "page": 2}).json()
        self.assertEqual((empty_page["count"], empty_page["data"]), (1, []))

    def test_jwt_permissions_and_public_cache_scope(self):
        """Check token expiry, account status, External membership and the vehicle cache."""
        internal = User.objects.create_user(username="catalog-internal")
        internal.groups.add(Group.objects.get(name="Internal"))
        external = User.objects.create_user(username="catalog-external")
        external.groups.add(Group.objects.get(name="External"))
        disabled = User.objects.create_user(username="catalog-disabled")
        disabled.groups.add(Group.objects.get(name="Internal"))
        disabled_token = AccessToken.for_user(disabled)
        disabled.is_active = False
        disabled.save(update_fields=["is_active"])
        expired_token = AccessToken.for_user(internal)
        expired_token.set_exp(lifetime=timedelta(seconds=-60))

        client = APIClient()
        discs = "/api/goldfren/v2/kotouce/?states=true"
        for token, status in (
            (AccessToken.for_user(external), 403), (disabled_token, 401), (expired_token, 401),
        ):
            self.assertEqual(client.get(discs, HTTP_AUTHORIZATION=f"Bearer {token}").status_code, status)
        staff = {"HTTP_AUTHORIZATION": f"Bearer {AccessToken.for_user(internal)}"}
        self.assertEqual(client.get(discs, **staff).json()["count"], 6)

        vehicles = "/api/goldfren/internal/vozidla/kategorie?kategorie_kod=motocykly"
        internal_rows = client.get(vehicles, **staff).json()
        self.assertEqual({row["kod"] for row in internal_rows}, {1, 2, 3})
        self.assertIn("aktualizoval", internal_rows[0])
        public_rows = client.get(vehicles).json()
        self.assertEqual({row["kod"] for row in public_rows}, {1, 2})
        self.assertNotIn("aktualizoval", public_rows[0])

    def test_versioned_product_and_fitment_lists_use_filtered_totals(self):
        """Check row identity and filters for products, vehicles, manufacturers and fitments."""
        client = APIClient()
        base = "/api/goldfren/v2/"
        examples = (
            ("desticky/filter/?material=M", 1, "desticky:1"),
            ("vozidla/kategorie?kategorie_kod=motocykly", 2, "vozidlo:1"),
            ("vozidla/vyrobce/?search=test", 1, "vyrobce:1"),
            ("desticky/1/vozidla/?pozice=2", 1, "fitment:desticky:2:1:2"),
            ("vozidla/1/sortiment/desticky/", 1, "fitment:desticky:1:1:1"),
        )
        for path, count, row_id in examples:
            with self.subTest(path=path):
                response = client.get(base + path)
                self.assertEqual(response.status_code, 200)
                page = response.json()
                self.assertEqual(page["count"], count)
                self.assertEqual(page["data"][0]["row_id"], row_id)

        filtered = client.get(base + "kotouce/filter/?vnejsi_prumer_min=125")
        self.assertEqual(filtered.json()["count"], 0)
        invalid = client.get(base + "kotouce/filter/?vnejsi_prumer_min=125&vnejsi_prumer_max=100")
        self.assertEqual(invalid.status_code, 400)
        invalid_sort = client.get(base + "desticky/?ordering=arbitrary")
        self.assertEqual(invalid_sort.status_code, 400)
        detail = client.get(base + "kotouce/variants/1/").json()
        self.assertEqual((detail["row_id"], detail["cislo_dilu"]), ("variant:1", "D1-1"))
        self.assertEqual(client.get(base + "kotouce/variants/2/").status_code, 404)
        self.assertEqual(client.get(base + "kotouce/variants/2/?states=true").status_code, 403)

    def test_admin_vehicle_grid_filters_exports_and_updates_publication(self):
        """Keep admin list fields, raw editor fields and publication in their proper scope."""
        client = APIClient()
        base = "/api/goldfren/v2/"
        vehicles = base + "vozidla/admin/"
        data = {"kategorie_kod": "motocykly", "page_size": 1, "ordering": "-kod"}
        self.assertEqual(client.get(vehicles, data).status_code, 401)
        self.assertEqual(client.get(vehicles + "1/").status_code, 401)
        external = User.objects.create_user(username="vehicle-external")
        external.groups.add(Group.objects.get(name="External"))
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(external)}")
        self.assertEqual(client.get(vehicles, data).status_code, 403)
        self.assertEqual(client.get(vehicles + "1/").status_code, 403)
        self.assertEqual(client.get(vehicles + "export/", data).status_code, 403)

        editor = User.objects.create_user(username="vehicle-editor")
        editor.groups.add(Group.objects.get(name="Internal"))
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(editor)}")
        filters = [["model", "a"], ["model", "c"], ["vyrobce", "test"]]
        data["grid_filters"] = json.dumps(filters)
        page = client.get(vehicles, data)
        self.assertEqual(page.status_code, 200)
        page = page.json()
        self.assertEqual(page["count"], 2)
        self.assertEqual(page["data"][0]["row_id"], "vozidlo:3")
        self.assertFalse(page["data"][0]["publikovat"])
        self.assertEqual(client.get(vehicles, {**data, "page": 2}).json()["data"][0]["kod"], 1)
        self.assertEqual(client.get(vehicles, {**data, "grid_filters": '[["unknown","A"]]'}).status_code, 400)
        self.assertEqual(client.get(vehicles, {**data, "grid_filters": '[["all",{}]]'}).status_code, 400)
        exported = client.get(vehicles + "export/", {**data, "scope": "all"})
        self.assertEqual(exported.status_code, 200)
        rows = list(csv.DictReader(StringIO(b"".join(exported.streaming_content).decode("utf-8-sig"))))
        self.assertEqual([row["row_id"] for row in rows], ["vozidlo:3", "vozidlo:1"])

        payload = {
            "kategorie": 1, "subkategorie": 1, "vyrobce": 1, "typ": "New test vehicle",
            "oznaceni": "", "poznamka": "Private vehicle note", "rok_od": 2020, "rok_do": None,
            "vykon": None, "objem": 250, "publikovat": False,
        }
        created = client.post(base + "vozidla/create", payload, format="json")
        self.assertEqual(created.status_code, 201)
        vehicle_id = created.json()["id"]
        detail = client.get(f"{vehicles}{vehicle_id}/").json()
        self.assertIsNone(detail["rok_do"])
        self.assertEqual(detail["poznamka"], payload["poznamka"])
        self.assertFalse(detail["publikovat"])
        update = client.put(f"{base}vozidla/update/{vehicle_id}", {
            **detail, "typ": "Edited test vehicle", "publikovat": True,
        }, format="json")
        self.assertEqual(update.status_code, 200)
        detail = client.get(f"{vehicles}{vehicle_id}/").json()
        self.assertIsNone(detail["rok_do"])
        self.assertEqual(detail["poznamka"], payload["poznamka"])
        self.assertTrue(detail["publikovat"])
        client.credentials()
        public = client.get(base + "vozidla/filter/", {"search": "Edited test vehicle"}).json()
        self.assertEqual(public["data"][0]["kod"], vehicle_id)
        self.assertNotIn("poznamka", public["data"][0])

    def test_admin_product_pages_filters_and_full_record_fields(self):
        """Page internal rows and load the raw pad or base disc only when editing."""
        base = "/api/goldfren/v2/"
        client = APIClient()
        self.assertEqual(client.get(base + "desticky/admin/1/").status_code, 401)
        external = User.objects.create_user(username="admin-grid-external")
        external.groups.add(Group.objects.get(name="External"))
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(external)}")
        self.assertEqual(client.get(base + "desticky/admin/").status_code, 403)
        staff = User.objects.create_user(username="admin-grid-internal")
        staff.groups.add(Group.objects.get(name="Internal"))
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(staff)}")
        for category in ("adaptery", "brzdice", "desticky", "kotouce", "hadicky", "pumpy", "prislusenstvi"):
            with self.subTest(category=category):
                self.assertEqual(client.get(base + f"{category}/admin/").status_code, 200)

        with catalog_cursor() as cursor:
            cursor.execute("UPDATE d_desticka SET izolator_b_matrice = 'Preserve this value' WHERE kod = 1")
        endpoint = base + "desticky/admin/"
        params = {
            "grid_filters": json.dumps([["cislo_dilu", "a1"], ["cislo_dilu", "a2"], ["material", "m"]]),
            "ordering": "-cislo_dilu", "page_size": 1,
        }
        first = client.get(endpoint, params).json()
        self.assertEqual((first["count"], first["data"][0]["cislo_dilu"]), (2, "A2"))
        self.assertNotIn("izolator_b_matrice", first["data"][0])
        self.assertEqual(client.get(endpoint, {**params, "page": 2}).json()["data"][0]["cislo_dilu"], "A1")
        self.assertEqual(client.get(endpoint + "1/").json()["izolator_b_matrice"], "Preserve this value")
        self.assertEqual(client.get(base + "kotouce/admin/1/").json()["cislo_dilu"], "D1")
        self.assertEqual(client.get(base + "kotouce/admin/", {
            "grid_filters": '[["publikovat","false"]]',
        }).json()["count"], 3)
        invalid = client.get(endpoint, {"grid_filters": '[["izolator_b_matrice","private"]]'})
        self.assertEqual(invalid.status_code, 400)
        exported = client.get(endpoint + "export/", {**params, "scope": "all"})
        self.assertEqual(exported.status_code, 200)
        rows = list(csv.DictReader(StringIO(b"".join(exported.streaming_content).decode("utf-8-sig"))))
        self.assertEqual([row["cislo_dilu"] for row in rows], ["A2", "A1"])

    def test_versioned_manufacturer_admin_and_reporting_contracts(self):
        """Keep manufacturer update dates and the existing published grouped report."""
        base = "/api/goldfren/v2/"
        client = APIClient()
        report = base + "sortiment/desticky/"
        detail = base + "vozidla/vyrobce/admin/"
        self.assertEqual(client.get(report, {"vyrobce_kod": 1}).status_code, 401)
        self.assertEqual(client.get(detail + "1/").status_code, 401)
        staff = User.objects.create_user(username="manufacturer-report-internal")
        staff.groups.add(Group.objects.get(name="Internal"))
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(staff)}")
        with catalog_cursor() as cursor:
            cursor.execute("UPDATE d_vyrobce SET aktualizovano = '2026-07-04 10:00:00' WHERE kod = 1")
            cursor.execute("INSERT INTO d_vyrobce (kod, kategorie, nazev, publikovat) VALUES (2, 1, 'Unpublished maker', 0)")
            cursor.execute("INSERT INTO c_vozidlo_desticka (vozidlo, desticka, pozice) VALUES (1, 1, 2)")
            cursor.execute("INSERT INTO c_vozidlo_kotouc (vozidlo, kotouc, pozice) VALUES (1, 1, 1)")
        manufacturers = client.get(base + "vozidla/vyrobce/admin/", {
            "grid_filters": '[["aktualizovano","2026-07-04"],["kategorie_nazev","Motocykly"]]',
        }).json()
        self.assertEqual(manufacturers["count"], 1)
        self.assertIn("aktualizovano", manufacturers["data"][0])
        record = client.get(detail + "2/")
        self.assertEqual(record.status_code, 200)
        self.assertEqual(record["Cache-Control"], "no-store")
        self.assertEqual((record.json()["kod"], record.json()["nazev"], record.json()["publikovat"]), (2, "Unpublished maker", False))
        self.assertEqual(client.get(detail + "999/").status_code, 404)
        self.assertNotIn("aktualizovano", client.get(base + "vozidla/vyrobce/").json()["data"][0])
        for category in ("adaptery", "brzdice", "desticky", "kotouce", "hadicky", "pumpy", "prislusenstvi"):
            with self.subTest(category=category):
                self.assertEqual(client.get(base + f"sortiment/{category}/", {"vyrobce_kod": 1}).status_code, 200)
        page = client.get(report, {"vyrobce_kod": 1, "page_size": 1, "ordering": "oznaceni_vozidla"}).json()
        self.assertEqual(page["count"], 2)
        row = page["data"][0]
        self.assertEqual((row["cislo_dilu"], row["pozice"], row["material_text"]), ("A1", "Front, Rear", "M"))
        self.assertNotEqual(row["row_id"], client.get(report, {
            "vyrobce_kod": 1, "page_size": 1, "ordering": "oznaceni_vozidla", "page": 2,
        }).json()["data"][0]["row_id"])
        discs = client.get(base + "sortiment/kotouce/", {"vyrobce_kod": 1}).json()["data"]
        self.assertEqual({row["cislo_dilu"]: row["varianta_kod"] for row in discs}, {"D1": None, "D1-1": 1})

    def test_assignment_board_pages_work_for_unpublished_vehicles(self):
        """List only published product candidates while editing an unpublished vehicle."""
        base = "/api/goldfren/v2/vozidla/sortiment/"
        client = APIClient()
        available = base + "available/3/type/adaptery/"
        assigned = base + "assaigned/3/type/adaptery/"
        self.assertEqual(client.get(available).status_code, 401)
        staff = User.objects.create_user(username="assignment-editor")
        staff.groups.add(Group.objects.get(name="Internal"))
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(staff)}")
        with catalog_cursor() as cursor:
            cursor.execute("INSERT INTO c_sortiment (kod, nazev, image_categories) VALUES (6, 'Adaptér', '')")
            cursor.execute("UPDATE c_pozice SET sortiment = 6 WHERE kod IN (1, 2)")
            cursor.execute("""UPDATE d_adapter SET sortiment = 6, cislo_dilu = CONCAT('Adapter ', kod),
                              publikovat = (kod = 1)""")
            cursor.execute("INSERT INTO c_vozidlo_adapter (vozidlo, adapter, pozice) VALUES (3, 1, 1)")
        self.assertEqual([(row["kod"], row["pozice"]) for row in client.get(available).json()["data"]], [(1, 2)])
        self.assertEqual([(row["kod"], row["pozice"]) for row in client.get(assigned).json()["data"]], [(1, 1)])

    def test_public_grid_data_preserves_product_positions_and_compatibility(self):
        """Keep the rendered position labels while paging published public records."""
        client = APIClient()
        base = "/api/goldfren/v2/"
        with catalog_cursor() as cursor:
            cursor.execute("INSERT INTO c_vozidlo_desticka (vozidlo, desticka, pozice) VALUES (1, 1, 2)")
        products = client.get(base + "desticky/filter/", {"cislo_dilu": "A1", "page_size": 1})
        self.assertEqual(products.status_code, 200)
        page = products.json()
        self.assertEqual(page["count"], 1)
        self.assertEqual(page["data"][0]["pozice"], "Front, Rear")
        fitments = client.get(base + "desticky/1/compatibility/", {"page_size": 1, "ordering": "model"})
        self.assertEqual(fitments.status_code, 200)
        page = fitments.json()
        self.assertEqual(page["count"], 2)
        self.assertEqual(page["data"][0]["row_id"], "compatibility:desticky:1:1")
        self.assertEqual(page["data"][0]["pozice_nazev"], "Front, Rear")

    def test_public_grids_filter_and_sort_the_displayed_fields_before_paging(self):
        client = APIClient()
        base = "/api/goldfren/v2/"
        with catalog_cursor() as cursor:
            cursor.execute("UPDATE d_desticka SET material = 'Metal', oem_cisla = 'OEM%_1' WHERE kod = 1")
            cursor.execute("UPDATE d_desticka SET material = 'Resin', oem_cisla = 'ČÁST42' WHERE kod = 2")
            cursor.execute("INSERT INTO c_vozidlo_desticka (vozidlo, desticka, pozice) VALUES (1, 1, 2), (2, 2, 2)")
            cursor.execute("UPDATE d_kotouce SET od = 10.10 WHERE kod = 1")

        products = base + "desticky/filter/"
        params = {
            "grid_filters": json.dumps([
                ["pozice", "rear"], ["material", "MET"], ["material", "res"], ["all", "oem"], ["all", "část"],
            ]),
            "ordering": "-material",
            "page_size": 1,
        }
        first = client.get(products, params)
        self.assertEqual(first.status_code, 200)
        page = first.json()
        self.assertEqual((page["count"], page["total_pages"]), (2, 2))
        self.assertEqual([row["row_id"] for row in page["data"]], ["desticky:2"])
        next_url = urlsplit(page["next"])
        self.assertEqual(parse_qs(next_url.query)["grid_filters"], [params["grid_filters"]])
        second = client.get(f"{next_url.path}?{next_url.query}").json()
        self.assertEqual([row["row_id"] for row in second["data"]], ["desticky:1"])
        literal = client.get(products, {"grid_filters": '[["oem_cisla","%_"]]'}).json()
        self.assertEqual([row["row_id"] for row in literal["data"]], ["desticky:1"])
        unaccented = client.get(products, {"grid_filters": '[["oem_cisla","cast42"]]'}).json()
        self.assertEqual(unaccented["count"], 0)
        self.assertEqual(client.get(products, {"grid_filters": '[["aktualizoval","1"]]'}).status_code, 400)

        discs = base + "kotouce/"
        measurement = client.get(discs, {"grid_filters": '[["od","10.1"]]', "page_size": 1})
        self.assertEqual(measurement.status_code, 200)
        self.assertEqual(measurement.json()["count"], 2)
        zeros = client.get(discs, {"grid_filters": '[["od",".00"]]'}).json()
        self.assertEqual(zeros["count"], 0)

        compatibility = base + "desticky/1/compatibility/"
        vehicles = client.get(compatibility, {
            "grid_filters": '[["kategorie_nazev","motocykl"],["pozice_nazev","rear"]]',
            "ordering": "-pozice_nazev",
            "page_size": 1,
        })
        self.assertEqual(vehicles.status_code, 200)
        self.assertEqual(vehicles.json()["count"], 2)
        self.assertEqual(vehicles.json()["data"][0]["pozice_nazev"], "Rear")
        grouped = client.get(compatibility, {"grid_filters": '[["pozice_nazev","Front, Rear"]]'}).json()
        self.assertEqual([row["row_id"] for row in grouped["data"]], ["compatibility:desticky:1:1"])
        hidden = client.get(compatibility, {"grid_filters": '[["pozice_nazev","Hidden"]]'}).json()
        self.assertEqual(hidden["count"], 0)

    def test_sitemap_uses_canonical_urls_and_published_products_and_variants(self):
        response = self.client.get("/sitemap.xml", HTTP_HOST="catalog.goldfren.com")
        self.assertEqual(response.status_code, 200)
        sitemap = ElementTree.fromstring(response.content)
        urls = {node.text for node in sitemap.findall(".//{http://www.sitemaps.org/schemas/sitemap/0.9}loc")}
        origin = "https://catalog.goldfren.cz"
        self.assertTrue(all(url.startswith(f"{origin}/") for url in urls))
        self.assertIn(f"{origin}/sortiment", urls)
        self.assertIn(f"{origin}/desticky/1", urls)
        self.assertIn(f"{origin}/kotouce/1", urls)
        self.assertIn(f"{origin}/kotouce/variants/1", urls)
        self.assertNotIn(f"{origin}/kotouce/3", urls)
        self.assertNotIn(f"{origin}/kotouce/variants/2", urls)
        self.assertNotIn(f"{origin}/kotouce/variants/3", urls)

    def test_csv_page_all_and_selected_modes_share_the_grid_visibility_and_filters(self):
        """Verify public export denial, page parity, selected IDs and spreadsheet text handling."""
        base = "/api/goldfren/v2/"
        client = APIClient()
        self.assertEqual(client.get(base + "kotouce/export/?scope=all").status_code, 401)
        staff = User.objects.create_user(username="catalog-exporter")
        staff.groups.add(Group.objects.get(name="Internal"))
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(staff)}")

        def get_rows(response):
            """Read the UTF-8 CSV without its byte order mark."""
            self.assertEqual(response.status_code, 200)
            return list(csv.DictReader(StringIO(b"".join(response.streaming_content).decode("utf-8-sig"))))

        page = client.get(base + "kotouce/?page_size=1&page=2&ordering=-od&search=D1").json()
        exported = get_rows(client.get(base + "kotouce/export/?page_size=1&page=2&ordering=-od&search=D1"))
        self.assertEqual([row["row_id"] for row in exported], [row["row_id"] for row in page["data"]])
        selected = client.post(base + "kotouce/export/?scope=selected&search=D1", {
            "row_ids": ["disc:2", "disc:1", "variant:2", "disc:2"],
        }, format="json")
        self.assertEqual([row["row_id"] for row in get_rows(selected)], ["disc:1", "disc:2"])
        self.assertEqual(len(get_rows(client.get(base + "kotouce/export/?scope=all"))), 3)
        self.assertEqual(len(get_rows(client.get(base + "kotouce/export/?scope=all&states=true"))), 6)

        with catalog_cursor() as cursor:
            cursor.execute("UPDATE d_adapter SET cislo_dilu = %s, publikovat = 1 WHERE kod = 1", (" =2+2",))
        csv_adapter = get_rows(client.get(base + "adaptery/export/?scope=all"))
        self.assertEqual(csv_adapter[0]["cislo_dilu"], "' =2+2")

    def test_versioned_adapter_update_rolls_back_if_attachment_write_fails(self):
        """Check the shared write response and rollback on a failing attachment."""
        client = APIClient()
        staff = User.objects.create_user(username="adapter-editor")
        staff.groups.add(Group.objects.get(name="Internal"))
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(staff)}")
        payload = {
            "cislo_dilu": "adapter-revised", "publikovat": True, "kategorie": 1,
            "obrazek": None, "vektor": None, "typ": None, "prumer": 100, "popis": None,
            "poznamka": None, "typ_uchyceni": "Radial", "roztec_brzdic": 90,
        }
        with catalog_cursor() as cursor:
            cursor.execute("UPDATE d_adapter SET cislo_dilu = 'adapter-original' WHERE kod = 1")
        path = "/api/goldfren/v2/adaptery/update/1"
        invalid = client.put(path, {**payload, "typ_uchyceni": None}, format="json")
        self.assertEqual(invalid.status_code, 500)
        self.assertFalse(CatalogAuditEvent.objects.filter(resource="adaptery", record_id=1).exists())
        with catalog_cursor() as cursor:
            cursor.execute("SELECT cislo_dilu, aktualizoval FROM d_adapter WHERE kod = 1")
            self.assertEqual(cursor.fetchone(), ("adapter-original", None))
        self.assertEqual(client.put(path, payload, format="json").status_code, 200)
        audit = CatalogAuditEvent.objects.get(resource="adaptery", record_id=1)
        self.assertEqual(audit.details["changes"]["cislo_dilu"],
                         {"before": "adapter-original", "after": payload["cislo_dilu"]})
        self.assertEqual(audit.details["changes"]["typ_uchyceni"], {"before": None, "after": "Radial"})
        with catalog_cursor() as cursor:
            cursor.execute("SELECT typ_uchyceni FROM d_adapter_attachment WHERE adapter_kod = 1")
            self.assertEqual(cursor.fetchone(), ("Radial",))

    def test_news_orders_by_last_marked_date_across_categories(self):
        with catalog_cursor() as cursor:
            cursor.execute("UPDATE d_adapter SET publikovat = 1, is_new = 1 WHERE kod = 1")
            cursor.execute("UPDATE d_kotouce SET is_new = 1 WHERE kod = 1")
        now = timezone.now()
        def event(category, hours, changes):
            CatalogAuditEvent.objects.create(
                resource=category, record_id=1, actor_id=1, occurred_at=now + timedelta(hours=hours),
                action="updated", details={"changes": changes},
            )
        event("adaptery", -2, {"is_new": {"after": 1}})
        event("kotouce", -1, {"is_new": {"after": True}})
        event("adaptery", 0, {"poznamka": {"after": "ordinary edit"}})
        news = "/api/goldfren/v2/novinky/"
        self.assertEqual([r["category"] for r in self.client.get(news).json()["data"]], ["kotouce", "adaptery"])
        event("adaptery", 1, {"is_new": {"before": 0, "after": 1}})
        self.assertEqual(self.client.get(news, {"page_size": 1}).json()["data"][0]["category"], "adaptery")

    def test_versioned_product_writes_audit_publication_and_control_news(self):
        """Create, publish, and unmark a new product in every category."""
        with catalog_cursor() as cursor:
            cursor.executemany("INSERT INTO c_sortiment (kod, nazev, image_categories) VALUES (%s, %s, '')", [
                (1, "Pad"), (2, "Disc"), (3, "Caliper"), (4, "Hose"),
                (5, "Accessory"), (6, "Adapter"), (7, "Pump"),
            ])
        client = APIClient()
        public = APIClient(REMOTE_ADDR="192.0.2.1")
        news = "/api/goldfren/v2/novinky/"
        staff = User.objects.create_user(username="catalog-writer")
        staff.groups.add(Group.objects.get(name="Internal"))
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {AccessToken.for_user(staff)}")
        payload = {
            "cislo_dilu": "Versioned test part", "publikovat": False, "is_new": True, "kategorie": 1,
            "obrazek": None, "vektor": None, "typ": None, "prumer": 100, "popis": None,
            "poznamka": None, "typ_uchyceni": "Radial", "roztec_brzdic": 90, "pocet_pistku": 2,
            "konkurence_braking": None, "konkurence_ngbrakes": None, "material_text": None,
            "oem_cisla": None, "obchodni_nazev": None,
            "material": {
                name: {"material": None, "tloustka": None, "matrice": None}
                for name in ("plech_a", "plech_b", "izolator_a", "izolator_b", "segment_a", "segment_b")
            },
            "konkurence": {
                name: None for name in ("sbs", "ebc", "ferodo", "a2z", "rapco", "grove", "cleveland", "matco")
            },
        }
        for category in ("adaptery", "brzdice", "desticky", "hadicky", "kotouce", "prislusenstvi", "pumpy"):
            with self.subTest(category=category):
                base = f"/api/goldfren/v2/{category}/"
                created = client.post(base + "create", payload, format="json")
                self.assertEqual(created.status_code, 201, created.content)
                record_id = created.json()["id"]
                self.assertEqual(client.get(base + str(record_id)).status_code, 404)
                self.assertIs(client.get(f"{base}admin/{record_id}/").json()["is_new"], True)
                filters = {"category": category, "search": "test part"}
                self.assertEqual(public.get(news, filters).json()["count"], 0)
                publication = f"{base}publication/{record_id}"
                self.assertEqual(client.patch(publication + "?pbl=invalid").status_code, 400)
                self.assertEqual(client.patch(publication + "?pbl=true").status_code, 200)
                detail = client.get(base + str(record_id)).json()
                self.assertTrue(detail["publikovat"])
                self.assertEqual(detail["aktualizoval"], staff.pk)
                item, = public.get(news, filters).json()["data"]
                self.assertEqual((item["category"], item["kod"], item["cislo_dilu"]),
                                 (category, record_id, payload["cislo_dilu"]))
                self.assertEqual(public.get(news, {**filters, "search": "%"}).json()["count"], 0)

                update = f"{base}update/{record_id}"
                edit_payload = {key: value for key, value in payload.items() if key != "is_new"}
                edit_payload["publikovat"] = True
                saved = client.put(update, edit_payload, format="json")
                self.assertEqual(saved.status_code, 200, saved.content)
                self.assertEqual(public.get(news, filters).json()["count"], 1)

                flag = f"{base}admin/{record_id}/news/"
                self.assertIn(public.patch(flag, {"is_new": False}, format="json").status_code, (401, 403))
                self.assertEqual(client.patch(flag, {}, format="json").status_code, 400)
                saved = client.patch(flag, {"is_new": False}, format="json")
                self.assertEqual(saved.status_code, 200, saved.content)
                self.assertIs(saved.json()["is_new"], False)
                self.assertEqual(public.get(news, filters).json()["count"], 0)
                self.assertEqual(client.patch(flag, {"is_new": True}, format="json").status_code, 200)
                self.assertEqual(public.get(news, filters).json()["count"], 1)

                saved = client.put(update, {**edit_payload, "is_new": False}, format="json")
                self.assertEqual(saved.status_code, 200, saved.content)
                self.assertIs(client.get(f"{base}admin/{record_id}/").json()["is_new"], False)
                self.assertEqual(public.get(news, filters).json()["count"], 0)
