import base64
import csv
from io import StringIO

from django.contrib.auth.models import Group, Permission, User
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from goldfren.database import CORE_DB


@override_settings(CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}})
class AccountMySQLContracts(TestCase):
    """Check role, account management and token behavior against the core schema."""

    databases = {CORE_DB}
    password = " long-Catalog-key=7502 "

    @classmethod
    def setUpTestData(cls):
        """Create users for the catalog roles and grant the three dashboard permissions."""
        internal = Group.objects.get(name="Internal")
        external = Group.objects.get(name="External")
        cls.staff = User.objects.create_user(username="staff-only", is_staff=True)
        cls.delegated = User.objects.create_user(username="delegated-manager", password=cls.password)
        cls.superuser = User.objects.create_user(username="site-superuser", is_staff=True, is_superuser=True)
        cls.reader = User.objects.create_user(username="read-only")
        cls.external = User.objects.create_user(username="external-app", password=cls.password)
        cls.regular = User.objects.create_user(username="editable-user")
        for user in (cls.staff, cls.delegated, cls.reader, cls.regular):
            user.groups.add(internal)
        cls.external.groups.add(external)
        permissions = Permission.objects.filter(content_type__app_label="Accounts", content_type__model="catalogaccount")
        cls.delegated.user_permissions.add(*permissions)
        view_permission = permissions.get(codename="view_catalog_accounts")
        cls.reader.user_permissions.add(view_permission)
        cls.external.user_permissions.add(view_permission)

    def setUp(self):
        """Start each request sequence with a fresh throttle cache."""
        cache.clear()
        self.client = APIClient()
        self.base = "/api/goldfren/v2/"

    def authorize(self, user):
        """Make subsequent requests with a real bearer token for this account."""
        token = str(AccessToken.for_user(user))
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        return token

    def test_account_permissions_are_independent_of_staff_status(self):
        """Require the explicit permission for listing, creating and editing accounts."""
        accounts = self.base + "users/"
        for user in (self.staff, self.external):
            with self.subTest(user=user.username):
                self.authorize(user)
                self.assertEqual(self.client.get(accounts).status_code, 403)

        self.authorize(self.reader)
        self.assertEqual(self.client.get(accounts).status_code, 200)
        self.assertEqual(self.client.post(accounts + "register/", {}, format="json").status_code, 403)
        self.assertEqual(self.client.patch(f"{accounts}{self.regular.pk}/", {}, format="json").status_code, 403)

        self.authorize(self.delegated)
        self.assertEqual(self.client.patch(f"{accounts}{self.staff.pk}/", {"is_valid": False}, format="json").status_code, 403)
        self.assertEqual(self.client.patch(f"{accounts}{self.regular.pk}/", {"is_staff": True}, format="json").status_code, 403)
        self.assertEqual(self.client.patch(f"{accounts}{self.delegated.pk}/", {"is_valid": False}, format="json").status_code, 403)
        saved = self.client.put(f"{accounts}{self.regular.pk}/", {
            "first_name": "Updated", "is_valid": False,
        }, format="json")
        self.assertEqual(saved.status_code, 200)
        self.assertFalse(saved.json()["is_valid"])
        self.assertEqual(saved.json()["first_name"], "Updated")
        self.assertEqual(self.client.get("/api/goldfren/internal/users/").status_code, 200)

    def test_registration_validates_password_and_restricts_staff_assignment(self):
        """Check password policy and ensure account managers cannot create staff accounts."""
        registration = self.base + "users/register/"
        self.authorize(self.delegated)
        self.assertEqual(self.client.post(registration, {
            "username": "new-weak-account", "password": "password",
        }, format="json").status_code, 400)
        self.assertFalse(User.objects.filter(username="new-weak-account").exists())
        self.assertEqual(self.client.post(registration, {
            "username": "new-staff-account", "password": self.password, "is_staff": True,
        }, format="json").status_code, 403)

        valid = self.client.post(registration, {
            "username": "new-external-account", "password": self.password, "group": "External",
        }, format="json")
        self.assertEqual(valid.status_code, 201)
        user = User.objects.get(pk=valid.json()["id"])
        self.assertTrue(user.check_password(self.password))
        self.assertEqual(list(user.groups.values_list("name", flat=True)), ["External"])

        self.authorize(self.superuser)
        staff = self.client.post(registration, {
            "username": "new-staff-account", "password": self.password, "is_staff": True,
        }, format="json")
        self.assertEqual(staff.status_code, 201)
        self.assertTrue(User.objects.get(pk=staff.json()["id"]).is_staff)

    def test_login_returns_the_actual_token_expiration_and_password_change_revokes_it(self):
        """Use the issued JWT to check the login metadata and password-change behavior."""
        credentials = base64.b64encode(f"{self.delegated.username}:{self.password}".encode()).decode()
        login = self.client.post(self.base + "auth/", HTTP_AUTHORIZATION=f"Basic {credentials}")
        self.assertEqual(login.status_code, 200)
        data = login.json()
        token = AccessToken(data["access"])
        self.assertEqual(data["expire"], token["exp"])
        self.assertEqual(token["exp"] - token["iat"], data["lifetime_seconds"])
        self.assertTrue(data["user"]["canViewUsers"])
        self.assertTrue(data["user"]["canAddUsers"])
        self.assertTrue(data["user"]["canChangeUsers"])

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {data['access']}")
        self.assertEqual(self.client.get(self.base + "users/").status_code, 200)
        changed = self.client.post(self.base + "users/change_password/", {
            "old_password": self.password, "new_password": "different long+Catalog-key=5945",
        }, format="json")
        self.assertEqual(changed.status_code, 200)
        self.assertEqual(self.client.get(self.base + "users/").status_code, 401)

    def test_user_export_respects_group_selection_and_permissions(self):
        """Intersect selected account IDs with the authorized, filtered account list."""
        self.authorize(self.reader)
        public_list = self.client.get(self.base + "users/?group=Internal&page_size=1").json()
        self.assertEqual(public_list["count"], 3)
        self.assertEqual(len(public_list["data"]), 1)
        self.assertIn("group=Internal", public_list["next"])

        response = self.client.post(self.base + "users/export/?scope=selected&group=Internal", {
            "row_ids": [f"user:{self.regular.pk}", f"user:{self.external.pk}"],
        }, format="json")
        self.assertEqual(response.status_code, 200)
        rows = list(csv.DictReader(StringIO(b"".join(response.streaming_content).decode("utf-8-sig"))))
        self.assertEqual([row["row_id"] for row in rows], [f"user:{self.regular.pk}"])
        self.assertNotIn("password", rows[0])
        self.authorize(self.staff)
        self.assertEqual(self.client.get(self.base + "users/export/?scope=all").status_code, 403)

    def test_external_login_returns_a_token_without_dashboard_account_data(self):
        """Keep the External login contract and deny access to internal operations."""
        credentials = base64.b64encode(f"{self.external.username}:{self.password}".encode()).decode()
        login = self.client.post(self.base + "auth/", HTTP_AUTHORIZATION=f"Basic {credentials}")
        self.assertEqual(login.status_code, 200)
        data = login.json()
        self.assertNotIn("user", data)
        token = AccessToken(data["access"])
        self.assertEqual(token["group"], "External")
        self.assertEqual(data["expire"], token["exp"])
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {data['access']}")
        self.assertEqual(self.client.get(self.base + "users/").status_code, 403)
        self.assertEqual(self.client.get(self.base + "kotouce/?states=true").status_code, 403)

    def test_delegated_staff_cannot_enter_django_account_administration(self):
        """Block system user and group forms even when a delegated account has staff status."""
        self.delegated.is_staff = True
        self.delegated.save(update_fields=["is_staff"])
        self.delegated.user_permissions.add(*Permission.objects.filter(
            content_type__app_label="auth", codename__in=("view_user", "change_user", "view_group", "change_group"),
        ))
        self.client.force_login(self.delegated)
        self.assertEqual(self.client.get("/admin/auth/user/").status_code, 403)
        self.assertEqual(self.client.get("/admin/auth/group/").status_code, 403)
