from datetime import timezone

from django.contrib.auth.models import User
from django.db.models import Q, TextField, Value
from django.db.models.functions import Cast, Concat
from rest_framework import serializers
from rest_framework.exceptions import ValidationError

from Accounts.models import AccountAuditEvent
from Catalog.models import CatalogAuditEvent
from GoldFrenAPI.Services.catalog_audit import RECORDS


PAGE_SIZE = 20
AUTH_ACTIONS = ("signed_in", "signed_out", "password_changed")
ACCOUNT_ACTIONS = ("profile_updated", "account_created", "account_updated")
CATALOG_ACTIONS = ("created", "updated", "published", "unpublished", "assignments_updated", "media_uploaded")
SOURCES = {"account": AccountAuditEvent, "catalog": CatalogAuditEvent}
EVENT_FIELDS = ("id", "actor_id", "occurred_at", "action", "resource", "record_id", "record_label", "details")


def record_account_event(actor_id, action, *, target=None, fields=(), **event):
    """Log account actions with field names only, without credentials or profile values."""
    return AccountAuditEvent.objects.create(
        actor_id=actor_id, action=action, resource="user" if target else "",
        record_id=target.pk if target else None, record_label=target.username if target else "",
        details={"fields": sorted(fields)} if fields else {}, **event,
    )


def read_position(cursor):
    try:
        timestamp, source, key = cursor.split(",")
        if source not in SOURCES:
            raise ValueError
        occurred_at = serializers.DateTimeField(default_timezone=timezone.utc).run_validation(timestamp)
        event_id = serializers.IntegerField(min_value=1, max_value=2**63 - 1).run_validation(key)
        return occurred_at, source, event_id
    except (ValueError, ValidationError) as error:
        raise ValidationError({"cursor": "Invalid activity cursor."}) from error


class AuditFilterSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=("auth", "account", "catalog"), required=False)
    cursor = serializers.CharField(max_length=100, required=False)


class AuditLogFilterSerializer(AuditFilterSerializer):
    actor = serializers.CharField(max_length=255, required=False)
    action = serializers.ChoiceField(choices=(*AUTH_ACTIONS, *ACCOUNT_ACTIONS, *CATALOG_ACTIONS), required=False)
    resource = serializers.ChoiceField(choices=("none", "user", *RECORDS), required=False)
    record_id = serializers.IntegerField(min_value=1, max_value=2**31 - 1, required=False)
    search = serializers.CharField(max_length=255, required=False)
    from_at = serializers.DateTimeField(default_timezone=timezone.utc, required=False)
    until_at = serializers.DateTimeField(default_timezone=timezone.utc, required=False)

    def validate(self, data):
        start, end = data.get("from_at"), data.get("until_at")
        if start is not None and end is not None and start >= end:
            raise ValidationError({"until_at": "The end must be after the start."})
        return data


def matching_actor_ids(search):
    """Find current accounts by name and let exact IDs find deleted accounts too."""
    users = User.objects.alias(full_name=Concat("first_name", Value(" "), "last_name"))
    matched = users.filter(Q(username__icontains=search) | Q(full_name__icontains=search))
    actor_ids = set(matched.values_list("pk", flat=True))
    numeric = search.removeprefix("#")
    if numeric.isascii() and numeric.isdecimal() and len(numeric) <= 10:
        actor_id = int(numeric)
        if 1 <= actor_id <= 2**31 - 1:
            actor_ids.add(actor_id)
    return actor_ids


def audit_page(
    actor_id=None, *, kind=None, cursor=None, actor=None, search=None,
    action=None, resource=None, record_id=None, from_at=None, until_at=None,
):
    """Merge indexed slices by timestamp and source, including simultaneous events."""
    position = read_position(cursor) if cursor else None
    actor_ids = matching_actor_ids(actor) if actor_id is None and actor else None
    filters = {
        "action": action, "resource": "" if resource == "none" else resource, "record_id": record_id,
        "occurred_at__gte": from_at, "occurred_at__lt": until_at,
    }
    conditions = {lookup: value for lookup, value in filters.items() if value is not None}
    events = []
    for source, model in SOURCES.items():
        if kind and (kind == "catalog") != (source == "catalog"):
            continue
        query = model.objects.filter(**conditions)
        if actor_id is not None:
            query = query.filter(actor_id=actor_id)
        elif actor_ids is not None:
            query = query.filter(actor_id__in=actor_ids)
        if search:
            query = query.alias(details_text=Cast("details", TextField())).filter(
                Q(record_label__icontains=search) | Q(details_text__icontains=search),
            )
        if kind == "auth":
            query = query.filter(action__in=AUTH_ACTIONS)
        if kind == "account":
            query = query.exclude(action__in=AUTH_ACTIONS)
        if position:
            occurred_at, boundary_source, event_id = position
            older = Q(occurred_at__lt=occurred_at)
            if source < boundary_source:
                older |= Q(occurred_at=occurred_at)
            elif source == boundary_source:
                older |= Q(occurred_at=occurred_at, id__lt=event_id)
            query = query.filter(older)
        events.extend({"source": source, **event} for event in
                      query.order_by("-occurred_at", "-id").values(*EVENT_FIELDS)[:PAGE_SIZE + 1])
    events.sort(key=lambda event: (event["occurred_at"], event["source"], event["id"]), reverse=True)
    next_cursor = None
    if len(events) > PAGE_SIZE:
        boundary = events[PAGE_SIZE - 1]
        next_cursor = f'{boundary["occurred_at"].isoformat()},{boundary["source"]},{boundary["id"]}'
    page = events[:PAGE_SIZE]
    if actor_id is None:
        users = User.objects.in_bulk({event["actor_id"] for event in page})
        for event in page:
            user = users.get(event["actor_id"])
            event["actor"] = {"username": user.username, "name": user.get_full_name()} if user else None
    else:
        for event in page:
            event.pop("actor_id")
    return {"data": page, "next_cursor": next_cursor}
