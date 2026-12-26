import re
from dataclasses import dataclass

from django.contrib.auth.models import Group, User
from django.db.models import Count, Q, QuerySet, Window
from django.db.models import CharField, F
from django.db.models.functions import Cast
from rest_framework.exceptions import NotFound

from GoldFrenAPI.Authentication.Auth_Serializers import UserSerializer
from GoldFrenAPI.Repositories.catalog_page import group_grid_filters


USER_COLUMNS = ("row_id", *UserSerializer.Meta.fields)
ACCOUNT_GRID_FIELDS = ("username", "first_name", "last_name", "is_valid", "is_staff", "date_joined", "last_login")


def users_for_group(group_name, user_id, *, include_self=False):
    """Build the existing account list, omitting the caller when a group is selected."""
    users = User.objects.prefetch_related("groups")
    if group_name:
        if not Group.objects.filter(name=group_name).exists():
            raise NotFound("Group not found.")
        users = users.filter(groups__name=group_name)
        if not include_self:
            users = users.exclude(pk=user_id)
    return users


@dataclass(frozen=True)
class AccountQuery:
    """Hold the matching Django queryset shared by account pages and their exports."""

    users: QuerySet
    columns = USER_COLUMNS

    def rows(self, users):
        """Serialize public dashboard fields and stable IDs for the given account rows."""
        serializer = UserSerializer()
        for user in users:
            row = serializer.to_representation(user)
            row["row_id"] = f"user:{user.pk}"
            yield row

    def page(self, number, size):
        """Return the requested slice without loading the complete account list."""
        start = (number - 1) * size
        users = list(self.users.annotate(matching_count=Window(Count("pk")))[start:start + size])
        if users:
            return users[0].matching_count, tuple(self.rows(users))
        return (self.users.count() if start else 0), ()

    def export_rows(self, row_ids=None):
        """Read the filtered account rows, intersecting selected IDs when supplied."""
        users = self.users
        if row_ids is not None:
            matches = (re.fullmatch(r"user:([1-9][0-9]{0,9})", row_id) for row_id in row_ids)
            ids = [
                int(match[1]) for match in matches if match and int(match[1]) <= 2**31 - 1
            ]
            users = users.filter(pk__in=ids)
        return self.rows(users.iterator(chunk_size=200))


def accounts_query(*, ordering, search, caller_id, group=None, is_active=None, grid_filters=(), include_self=False):
    """Apply the group, status and text filters used by both account pages and exports."""
    users = users_for_group(group, caller_id, include_self=include_self)
    if is_active is not None:
        users = users.filter(is_active=is_active)
    if search:
        users = users.filter(
            Q(username__icontains=search) | Q(first_name__icontains=search)
            | Q(last_name__icontains=search) | Q(email__icontains=search),
        )
    if grid_filters:
        users = users.alias(
            joined_text=Cast(F("date_joined"), CharField()),
            login_text=Cast(F("last_login"), CharField()),
        )
    aliases = {"is_valid": "is_active", "date_joined": "joined_text", "last_login": "login_text"}
    for column, terms in group_grid_filters(grid_filters).items():
        matching = Q(pk__in=[])
        for field in ACCOUNT_GRID_FIELDS if column == "all" else (column,):
            name = aliases.get(field, field)
            for term in terms:
                if field in ("is_valid", "is_staff"):
                    values = [value for value in (True, False) if term.lower() in f"{str(value).lower()} {int(value)}"]
                    matching |= Q(**{f"{name}__in": values})
                else:
                    value = term.replace("T", " ", 1) if field in ("date_joined", "last_login") else term
                    matching |= Q(**{f"{name}__icontains": value})
        users = users.filter(matching)
    if ordering.removeprefix("-") == "is_valid":
        ordering = "-is_active" if ordering.startswith("-") else "is_active"
    return AccountQuery(users.order_by(ordering, "pk"))
