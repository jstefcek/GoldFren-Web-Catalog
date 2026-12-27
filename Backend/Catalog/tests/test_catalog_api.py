import re
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import Mock, patch

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, override_settings
from django.urls import resolve
from PIL import Image
from rest_framework.test import APIClient

from GoldFrenAPI.Services.GA4_Service import (
    get_home_page_metrics, get_top_searched_manufacturers, get_web_stats_summary,
)
from GoldFrenAPI.Services.Image_Service import InvalidUpload, save_image_file
from GoldFrenAPI.urls import urlpatterns as legacy_api_patterns


def catalog_user(*, internal=False, active=True, superuser=False):
    """Build a user with the catalog access flags needed by the API tests."""
    groups = Mock()
    groups.filter.return_value.exists.return_value = internal
    return SimpleNamespace(
        is_authenticated=True, is_active=active, is_superuser=superuser, groups=groups, pk=7,
    )


@override_settings(CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}})
class CatalogPermissionTests(SimpleTestCase):
    def setUp(self):
        """Create a client for the catalog endpoints."""
        cache.clear()
        self.client = APIClient()
        self.base = "/api/goldfren/internal"

    def test_public_routes_reject_requests_for_unpublished_data(self):
        """Deny unpublished lists, searches and relationships before reading the database."""
        categories = {
            "adaptery": "adapter", "brzdice": "brzdic", "desticky": "desticka",
            "hadicky": "hadicka", "kotouce": "kotouc", "prislusenstvi": "prislusenstvi",
            "pumpy": "pumpa",
        }
        for category, product in categories.items():
            for route in ("", "filter", f"vozidla?{product}_id=1"):
                path, _, query = route.partition("?")
                with self.subTest(category=category, route=route):
                    response = self.client.get(f"{self.base}/{category}/{path}?{query}&states=True")
                    self.assertEqual(response.status_code, 403)

    @patch("GoldFrenAPI.Views.Catalog_Page_View.disc_query", **{"return_value.page.return_value": (0, ())})
    def test_only_active_internal_users_and_superusers_can_request_unpublished_discs(self, disc_query):
        """Apply the catalog role check even when the caller uses the versioned route directly."""
        for user, status in (
            (catalog_user(), 403),
            (catalog_user(internal=True, active=False), 403),
            (catalog_user(internal=True), 200),
            (catalog_user(superuser=True), 200),
        ):
            with self.subTest(user=user):
                self.client.force_authenticate(user=user)
                response = self.client.get("/api/goldfren/v2/kotouce/", {"states": "true"})
                self.assertEqual(response.status_code, status)
        self.assertEqual(disc_query.call_count, 2)

    @patch("GoldFrenAPI.Views.Catalog_Page_View.disc_query", **{"return_value.page.return_value": (0, ())})
    def test_false_publication_filter_does_not_require_authentication(self, disc_query):
        """Treat an explicit false filter as a request for published rows."""
        response = self.client.get("/api/goldfren/v2/kotouce/", {"states": "false"})
        self.assertEqual(response.status_code, 200)
        self.assertFalse(disc_query.call_args.kwargs["states"])

    @patch("GoldFrenAPI.Views.Image_View.save_image_file", return_value="/GoldFren_Media/kotouce/image/7.png")
    def test_upload_enforces_view_permissions(self, save_image):
        """Reject anonymous and external uploads before the file service runs."""
        for user, status in ((None, 401), (catalog_user(), 403), (catalog_user(internal=True), 200)):
            with self.subTest(user=user):
                if user is not None:
                    self.client.force_authenticate(user=user)
                response = self.client.post(f"{self.base}/image/", {
                    "sortiment": "kotouce", "file_type": "image", "component_id": "7",
                    "file_object": SimpleUploadedFile("test.png", b"fixture", content_type="image/png"),
                })
                self.assertEqual(response.status_code, status)
        save_image.assert_called_once()

    @patch("GoldFrenAPI.Views.Vozidla_View.update_vozidlo_sortiment", return_value=True)
    def test_assignment_view_validates_operations_and_uses_authenticated_editor(self, update_assignments):
        """Reject unknown operations before the transaction and ignore row-level audit input."""
        self.client.force_authenticate(user=catalog_user(internal=True))
        path = f"{self.base}/vozidla/sortiment/update/7"
        invalid = self.client.put(path, {"adaptery": {"UPD": [{"kod": 2, "pozice": 3}]}}, format="json")
        self.assertEqual(invalid.status_code, 400)
        update_assignments.assert_not_called()

        valid = self.client.put(path, {"adaptery": {"INS": [
            {"kod": "2", "pozice": 3, "aktualizoval": 100, "source": "added_from_available"},
        ]}}, format="json")
        self.assertEqual(valid.status_code, 200)
        update_assignments.assert_called_once_with(7, {"adaptery": {"INS": [{"kod": 2, "pozice": 3}]}}, 7)

    def test_existing_api_operations_all_have_versioned_routes(self):
        """Check that the v2 route tree covers every relative endpoint in the legacy API."""
        for namespace in legacy_api_patterns:
            for pattern in namespace.url_patterns:
                relative = str(namespace.pattern) + str(pattern.pattern)
                relative = re.sub(r"<int:\w+>", "7", relative)
                relative = re.sub(r"<str:\w+>", "desticky", relative)
                with self.subTest(path=relative):
                    self.assertIsNotNone(resolve(f"/api/goldfren/v2/{relative}"))

    @patch("GoldFrenAPI.Views.GA4_View.get_top_view_pages", return_value={"rows": []})
    def test_versioned_metrics_reuse_cached_reports_and_validate_limits(self, report):
        """Reuse matching reports and reject unbounded requests before calling analytics."""
        self.client.force_authenticate(user=catalog_user(internal=True))
        path = "/api/goldfren/v2/metrics/stats/pages"
        self.assertEqual(self.client.get(path, {"days": 0}).status_code, 400)
        self.assertEqual(self.client.get(path, {"limit": 101}).status_code, 400)
        self.assertEqual(self.client.get(path, {"limit": 5}).json(), {"rows": []})
        self.assertEqual(self.client.get(path, {"limit": 5}).json(), {"rows": []})
        report.assert_called_once_with(days=30, limit=5)


class DashboardAnalyticsTests(SimpleTestCase):
    """Cover dashboard period boundaries and comparisons outside the previous top ten."""

    @staticmethod
    def report(rows, thresholded=False):
        return SimpleNamespace(
            metadata=SimpleNamespace(subject_to_thresholding=thresholded),
            rows=[
                SimpleNamespace(
                    dimension_values=[SimpleNamespace(value=name)],
                    metric_values=[SimpleNamespace(value=str(value))],
                )
                for name, value in rows
            ],
        )

    @patch("GoldFrenAPI.Services.GA4_Service.datetime")
    @patch("GoldFrenAPI.Services.GA4_Service.connect")
    def test_dashboard_compares_calendar_periods_across_a_year_boundary(self, connect, clock):
        clock.now.return_value = datetime(2026, 1, 1, 10, tzinfo=timezone.utc)
        client = Mock()
        connect.return_value = (client, "1234", "UTC")
        client.batch_run_reports.return_value.reports = [
            self.report([("today", 9), ("yesterday", 7), ("day_before", 11)]),
            self.report([("this_month", 9), ("last_month", 125), ("earlier_month", 93)]),
            self.report([("Czechia", 60), ("Germany", 40), ("Austria", 21)]),
            self.report([("Germany", 45), ("Czechia", 50)], thresholded=True),
        ]

        data = get_home_page_metrics()
        self.assertEqual(data["periods"]["day_before"], ("2025-12-30", "2025-12-30"))
        self.assertEqual(data["periods"]["earlier_month"], ("2025-11-01", "2025-11-30"))
        self.assertEqual(data["last_month"], 125)
        self.assertEqual(data["earlier_month"], 93)
        self.assertEqual(data["country_periods"], {
            "current": ("2025-12-03", "2026-01-01"), "previous": ("2025-11-03", "2025-12-02"),
        })
        self.assertEqual(data["countries"], [
            {"country": "Czechia", "activeUsers": 60, "previousActiveUsers": 50},
            {"country": "Germany", "activeUsers": 40, "previousActiveUsers": 45},
            {"country": "Austria", "activeUsers": 21, "previousActiveUsers": None},
        ])

    @patch("GoldFrenAPI.Services.GA4_Service.datetime")
    @patch("GoldFrenAPI.Services.GA4_Service.connect")
    def test_manufacturer_comparison_reads_the_same_brands_without_the_ranking_limit(self, connect, clock):
        clock.now.return_value = datetime(2026, 1, 1, 10, tzinfo=timezone.utc)
        client = Mock()
        connect.return_value = (client, "1234", "UTC")
        client.run_report.side_effect = [
            self.report([("Honda", 18), ("KTM", 9)]),
            self.report([("Honda", 6)]),
        ]

        data = get_top_searched_manufacturers(limit=2)
        current, previous = [call.args[0] for call in client.run_report.call_args_list]
        self.assertEqual(current.limit, 2)
        self.assertEqual(previous.limit, 0)
        search, brands = previous.dimension_filter.and_group.expressions
        self.assertEqual(search.filter.string_filter.value, "vehicle_search")
        self.assertEqual(list(brands.filter.in_list_filter.values), ["Honda", "KTM"])
        self.assertEqual(data["manufacturers"], {"Honda": 18, "KTM": 9})
        self.assertEqual(data["previous_manufacturers"], {"Honda": 6, "KTM": 0})


class WebsiteSummaryTests(SimpleTestCase):
    """Verify that the website report compares adjacent, equally sized GA4 periods."""

    @patch("GoldFrenAPI.Services.GA4_Service.datetime")
    @patch("GoldFrenAPI.Services.GA4_Service.connect")
    def test_summary_reads_named_periods_and_keeps_current_totals(self, connect, clock):
        clock.now.return_value = datetime(2026, 12, 24, 10, tzinfo=timezone.utc)
        client = Mock()
        connect.return_value = (client, "1234", "UTC")
        client.run_report.return_value.rows = [
            SimpleNamespace(
                dimension_values=[SimpleNamespace(value=name)],
                metric_values=[SimpleNamespace(value=value) for value in fields],
            )
            for name, fields in [
                ("previous", ["5", "10", "20", "0.68", "7.5", "4"]),
                ("current", ["9", "8", "20", "0.7", "6.25", "0"]),
            ]
        ]
        summary = get_web_stats_summary(7)
        ranges = client.run_report.call_args.args[0].date_ranges
        self.assertEqual([(period.name, period.start_date, period.end_date) for period in ranges], [
            ("current", "2026-12-18", "2026-12-24"),
            ("previous", "2026-12-11", "2026-12-17"),
        ])
        self.assertEqual(summary["activeUsers"], 9)
        self.assertEqual(summary["engagementRate"], 70)
        self.assertEqual(summary["averageSessionDuration"], 6.25)
        self.assertEqual(summary["previous"]["sessions"], 10)
        self.assertEqual(summary["previous"]["engagementRate"], 68)

    @patch("GoldFrenAPI.Services.GA4_Service.datetime")
    @patch("GoldFrenAPI.Services.GA4_Service.connect")
    def test_today_excludes_yesterday_and_handles_missing_history(self, connect, clock):
        clock.now.return_value = datetime(2026, 12, 24, 10, tzinfo=timezone.utc)
        client = Mock()
        connect.return_value = (client, "1234", "UTC")
        client.run_report.return_value.rows = []

        summary = get_web_stats_summary(1)
        current, previous = client.run_report.call_args.args[0].date_ranges
        self.assertEqual((current.start_date, current.end_date), ("2026-12-24", "2026-12-24"))
        self.assertEqual((previous.start_date, previous.end_date), ("2026-12-23", "2026-12-23"))
        self.assertEqual(summary["activeUsers"], 0)
        self.assertIsNone(summary["previous"])


class CatalogUploadTests(SimpleTestCase):
    def setUp(self):
        """Use a temporary media root so the upload tests cannot modify the catalog."""
        media_directory = TemporaryDirectory()
        self.addCleanup(media_directory.cleanup)
        self.media_root = Path(media_directory.name)
        self.enterContext(override_settings(MEDIA_ROOT=self.media_root, MEDIA_URL="/GoldFren_Media/"))

    @override_settings(CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}})
    def test_grid_thumbnail_tracks_replaced_photos(self):
        """Cache the resized preview until the public photo is replaced."""
        photo = self.media_root / "desticky" / "image" / "001.jpg"
        photo.parent.mkdir(parents=True)
        Image.new("RGB", (640, 320), "red").save(photo)
        path = "/api/goldfren/v2/thumbnails/desticky/image/001.jpg"
        response = self.client.get(path)
        self.assertEqual(response["Content-Type"], "image/webp")
        with Image.open(BytesIO(response.content)) as preview:
            self.assertEqual(preview.size, (160, 80))
        with Image.open(BytesIO(self.client.get(path, {"size": "card"}).content)) as card:
            self.assertEqual(card.size, (640, 320))
        with patch("GoldFrenAPI.Services.Image_Service.Image.open", side_effect=AssertionError):
            self.assertEqual(self.client.get(path).content, response.content)

        Image.new("RGB", (300, 600), "blue").save(photo)
        with Image.open(BytesIO(self.client.get(path).content)) as preview:
            self.assertEqual(preview.size, (80, 160))
        photo.unlink()
        self.assertEqual(self.client.get(path).status_code, 404)

    @patch("GoldFrenAPI.Services.Image_Service.catalog_cursor")
    def test_invalid_upload_keeps_previously_saved_media(self, cursor_context):
        """Replace a photo only after the new raster file has been decoded and written."""
        cursor_context.return_value.__enter__.return_value.fetchone.return_value = (1,)
        image = BytesIO()
        Image.new("RGB", (4, 4), "red").save(image, format="PNG")
        url = save_image_file("kotouce", SimpleUploadedFile("valid.png", image.getvalue()), "image", "7")
        target = self.media_root / "kotouce" / "image" / "7.png"
        original = target.read_bytes()

        with self.assertRaises(InvalidUpload):
            save_image_file("kotouce", SimpleUploadedFile("broken.png", b"bad"), "image", "7")
        self.assertEqual(url, "/GoldFren_Media/kotouce/image/7.png")
        self.assertEqual(target.read_bytes(), original)
        self.assertEqual(list(target.parent.iterdir()), [target])

    @patch("GoldFrenAPI.Services.Image_Service.catalog_cursor")
    def test_svg_upload_rejects_active_content_and_document_types(self, cursor_context):
        """Accept static drawings and reject executable SVG or declared XML entities."""
        cursor_context.return_value.__enter__.return_value.fetchone.return_value = (1,)
        static = b'<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 L2 2"/></svg>'
        self.assertIn("7.svg", save_image_file("kotouce", SimpleUploadedFile("drawing.svg", static), "vector", "7"))

        for invalid in (
            static.replace(b"<path", b'<path onload="test()"'),
            b"<!DOCTYPE svg>" + static,
            static.replace(b"<path", b'<use href="https://example.test/drawing.svg#shape"/><path'),
        ):
            with self.subTest(invalid=invalid), self.assertRaises(InvalidUpload):
                save_image_file("kotouce", SimpleUploadedFile("drawing.svg", invalid), "vector", "7")

    def test_upload_destination_requires_a_known_category_and_numeric_id(self):
        """Reject invalid destinations before checking the database or writing a file."""
        for category, component in (("../kotouce", "7"), ("kotouce", "../7")):
            with self.subTest(category=category, component=component), self.assertRaises(InvalidUpload):
                save_image_file(category, SimpleUploadedFile("photo.png", b"fixture"), "image", component)
