import re
from dataclasses import dataclass

from django.contrib.auth.models import Group, User
from django.db.models import Count, Q, QuerySet, Window
from rest_framework.exceptions import NotFound

from GoldFrenAPI.Authentication.Auth_Serializers import UserSerializer


USER_COLUMNS = ("row_id", *UserSerializer.Meta.fields)


def users_for_group(group_name, user_id):
    """Build the existing account list, omitting the caller when a group is selected."""
    users = User.objects.prefetch_related("groups")
    if group_name:
        if not Group.objects.filter(name=group_name).exists():
            raise NotFound("Group not found.")
        users = users.filter(groups__name=group_name).exclude(pk=user_id)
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


def accounts_query(*, ordering, search, caller_id, group=None, is_active=None):
    """Apply the group, status and text filters used by both account pages and exports."""
    users = users_for_group(group, caller_id)
    if is_active is not None:
        users = users.filter(is_active=is_active)
    if search:
        users = users.filter(
            Q(username__icontains=search) | Q(first_name__icontains=search)
            | Q(last_name__icontains=search) | Q(email__icontains=search),
        )
    return AccountQuery(users.order_by(ordering, "pk"))
