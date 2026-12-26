import base64
import csv
import json
from datetime import timedelta
from io import StringIO

from django.contrib.auth.models import Group, Permission, User
from django.core.cache import cache
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import AccessToken

from Accounts.models import AccountAuditEvent, AccountSignIn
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
            "first_name": "Updated",
        }, format="json")
        self.assertEqual(saved.status_code, 200)
        self.assertTrue(saved.json()["is_valid"])
        self.assertEqual(saved.json()["first_name"], "Updated")
        self.assertEqual(self.client.get("/api/goldfren/internal/users/").status_code, 200)

    def test_only_superusers_can_deactivate_other_accounts(self):
        """Require a different superuser to deactivate an account in the catalog."""
        accounts = self.base + "users/"
        self.delegated.is_staff = True
        self.delegated.save(update_fields=["is_staff"])
        self.authorize(self.delegated)
        for user in (self.regular, self.staff, self.superuser):
            with self.subTest(user=user.username):
                response = self.client.patch(f"{accounts}{user.pk}/", {"is_valid": False}, format="json")
                self.assertEqual(response.status_code, 403)
                user.refresh_from_db()
                self.assertTrue(user.is_active)

        self.authorize(self.superuser)
        own = self.client.put(f"{accounts}{self.superuser.pk}/", {"is_valid": False}, format="json")
        self.assertEqual(own.status_code, 400)
        self.superuser.refresh_from_db()
        self.assertTrue(self.superuser.is_active)
        for user in (self.staff, self.regular):
            saved = self.client.patch(f"{accounts}{user.pk}/", {"is_valid": False}, format="json")
            self.assertEqual(saved.status_code, 200)
            self.assertFalse(saved.json()["is_valid"])

        self.authorize(self.delegated)
        reactivated = self.client.patch(f"{accounts}{self.regular.pk}/", {"is_valid": True}, format="json")
        self.assertEqual(reactivated.status_code, 200)
        self.assertTrue(reactivated.json()["is_valid"])

    def test_internal_user_can_edit_only_their_own_contact_details(self):
        """Allow self-service profile updates without granting account management."""
        profile = self.base + "auth/profile/"
        self.assertEqual(self.client.patch(profile, {"first_name": "Ava"}, format="json").status_code, 401)
        self.authorize(self.external)
        self.assertEqual(self.client.patch(profile, {"first_name": "Ava"}, format="json").status_code, 403)

        self.authorize(self.regular)
        self.assertEqual(self.client.patch(profile, {"email": "invalid"}, format="json").status_code, 400)
        self.assertEqual(self.client.patch(profile, {
            "first_name": "Ava", "is_staff": True, "id": self.reader.pk,
        }, format="json").status_code, 400)
        self.regular.refresh_from_db()
        self.assertEqual(self.regular.first_name, "")

        update = self.client.patch(profile, {
            "first_name": " Áva ", "last_name": "Rider", "email": "ava@example.invalid",
        }, format="json")
        self.assertEqual(update.status_code, 200)
        self.assertEqual(update["Cache-Control"], "no-store")
        self.assertEqual(update.json()["id"], self.regular.pk)
        self.assertEqual(update.json()["first_name"], "Áva")
        self.assertEqual(update.json()["email"], "ava@example.invalid")
        self.assertFalse(update.json()["canChangeUsers"])
        self.assertFalse(update.json()["isAdmin"])
        self.assertEqual(self.client.get(self.base + "auth/session/").json(), update.json())
        self.assertEqual(self.client.patch(profile, {"email": ""}, format="json").json()["email"], "")
        self.reader.refresh_from_db()
        self.assertEqual(self.reader.first_name, "")

    def test_account_grid_filters_within_the_selected_group(self):
        """Combine group, name and status filtering with stable paginated ordering."""
        self.authorize(self.delegated)
        params = {
            "group": "Internal", "ordering": "first_name", "page_size": 1,
            "grid_filters": json.dumps([["username", "edit"], ["username", "read"], ["is_valid", "true"]]),
        }
        first = self.client.get(self.base + "users/", params).json()
        self.assertEqual(first["count"], 2)
        second = self.client.get(self.base + "users/", {**params, "page": 2}).json()
        self.assertEqual({first["data"][0]["username"], second["data"][0]["username"]}, {"editable-user", "read-only"})
        self.assertEqual(self.client.get(self.base + "users/", {
            **params, "grid_filters": '[["password","foo"]]',
        }).status_code, 400)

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
        session = self.client.get(self.base + "auth/session/")
        self.assertEqual(session.status_code, 200)
        self.assertEqual(session.json(), data["user"])
        self.assertEqual(self.client.get(self.base + "users/").status_code, 200)
        changed = self.client.post(self.base + "users/change_password/", {
            "old_password": self.password, "new_password": "different long+Catalog-key=5945",
        }, format="json")
        self.assertEqual(changed.status_code, 200)
        self.assertEqual(self.client.get(self.base + "auth/session/").status_code, 401)
        self.assertEqual(self.client.get(self.base + "users/").status_code, 401)

    @override_settings(GOLDFREN_TRUST_NGINX_IP=False)
    def test_activity_keeps_only_the_last_five_successful_account_sign_ins(self):
        """Return the newest successful sign-ins only to the account that owns them."""
        activity = self.base + "auth/activity/"
        self.assertEqual(self.client.get(activity).status_code, 401)
        credentials = base64.b64encode(f"{self.delegated.username}:{self.password}".encode()).decode()
        attempted = base64.b64encode(f"{self.delegated.username}:incorrect".encode()).decode()
        ids = []
        for index in range(1, 8):
            login = self.client.post(
                self.base + "auth/", HTTP_AUTHORIZATION=f"Basic {credentials}",
                REMOTE_ADDR=f"192.0.2.{index}", HTTP_X_REAL_IP="198.51.100.10",
            )
            self.assertEqual(login.status_code, 200)
            ids.append(AccountSignIn.objects.filter(user=self.delegated).first().id)
        self.assertEqual(self.client.post(self.base + "auth/", HTTP_AUTHORIZATION=f"Basic {attempted}").status_code, 401)
        self.assertEqual(AccountSignIn.objects.filter(user=self.delegated).count(), 5)
        self.assertEqual(AccountAuditEvent.objects.filter(actor_id=self.delegated.pk, action="signed_in").count(), 7)

        self.authorize(self.reader)
        other_account = self.client.get(activity, {"user_id": self.delegated.pk})
        self.assertEqual(other_account.status_code, 200)
        self.assertEqual(other_account.json()["sign_ins"], [])
        self.authorize(self.external)
        self.assertEqual(self.client.get(activity).status_code, 403)

        self.authorize(self.delegated)
        own = self.client.get(activity)
        self.assertEqual(own.status_code, 200)
        self.assertEqual(own["Cache-Control"], "no-store")
        body = own.json()
        self.assertIn("member_since", body)
        self.assertEqual([row["id"] for row in body["sign_ins"]], list(reversed(ids[-5:])))
        self.assertTrue(all(set(row) == {"id", "signed_in_at", "ip_address"} for row in body["sign_ins"]))
        self.assertEqual([row["ip_address"] for row in body["sign_ins"]], [f"192.0.2.{index}" for index in range(7, 2, -1)])
        self.assertFalse(AccountAuditEvent.objects.filter(actor_id=self.delegated.pk, details__has_key="ip_address").exists())

    @override_settings(GOLDFREN_TRUST_NGINX_IP=True)
    def test_recent_sign_ins_use_the_trusted_ip_and_allow_unknown_addresses(self):
        """Store IPv6 from Nginx and leave older or invalid addresses empty."""
        earlier = AccountSignIn.objects.create(user=self.delegated, signed_in_at=timezone.now() - timedelta(days=1))
        credentials = base64.b64encode(f"{self.delegated.username}:{self.password}".encode()).decode()
        for address in ("2001:0DB8:0:0::17", "192.0.2.1, 192.0.2.2", "::ffff:192.0.2.14"):
            result = self.client.post(
                self.base + "auth/", HTTP_AUTHORIZATION=f"Basic {credentials}", HTTP_X_REAL_IP=address,
                REMOTE_ADDR="172.18.0.2", HTTP_X_FORWARDED_FOR="198.51.100.10",
            )
            self.assertEqual(result.status_code, 200)

        self.authorize(self.delegated)
        history = self.client.get(self.base + "auth/activity/").json()["sign_ins"]
        self.assertEqual([entry["ip_address"] for entry in history], ["192.0.2.14", None, "2001:db8::17", None])
        self.assertEqual(history[-1]["id"], earlier.pk)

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
        self.assertEqual(self.client.get(self.base + "auth/session/").status_code, 403)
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
        self.assertEqual(self.client.get(reverse("admin:auth_user_changelist")).status_code, 403)
        self.assertEqual(self.client.get(reverse("admin:auth_group_changelist")).status_code, 403)

    def test_django_admin_keeps_the_superusers_own_active_status_read_only(self):
        """Keep the caller's status out of the system admin form and any submitted changes."""
        self.client.force_login(self.superuser)
        own = reverse("admin:auth_user_change", args=[self.superuser.pk])
        other = reverse("admin:auth_user_change", args=[self.staff.pk])
        self.assertNotIn("is_active", self.client.get(own).context["adminform"].form.fields)
        self.assertIn("is_active", self.client.get(other).context["adminform"].form.fields)
        change = self.client.post(own, {
            "username": self.superuser.username,
            "first_name": "Updated",
            "is_staff": "on",
            "is_superuser": "on",
            "is_active": "",
            "date_joined_0": "2026-01-01",
            "date_joined_1": "12:00:00",
        })
        self.assertEqual(change.status_code, 302)
        self.superuser.refresh_from_db()
        self.assertEqual(self.superuser.first_name, "Updated")
        self.assertTrue(self.superuser.is_active)
