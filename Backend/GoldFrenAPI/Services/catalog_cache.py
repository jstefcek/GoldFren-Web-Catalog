from uuid import uuid4

from django.core.cache import cache
from django.db import transaction

from goldfren.database import CATALOG_DB


CATALOG_REVISION_KEY = "catalog:revision"


def catalog_revision():
    """Return the cache revision shared by category, product and vehicle reads."""
    return cache.get_or_set(CATALOG_REVISION_KEY, lambda: uuid4().hex, timeout=None)


def vehicle_assignments_cache_key(vehicle_id):
    """Build the cache key for published assignments for one vehicle."""
    prefix = f"catalog:published:vehicle-assignments:{vehicle_id}"
    revision = cache.get_or_set(prefix, lambda: uuid4().hex, timeout=None)
    return f"{prefix}:{catalog_revision()}:{revision}"


def invalidate_vehicle_assignments_on_commit(vehicle_id):
    """Invalidate the vehicle's assignment cache after the catalog transaction commits."""
    prefix = f"catalog:published:vehicle-assignments:{vehicle_id}"
    transaction.on_commit(lambda: cache.set(prefix, uuid4().hex, timeout=None), using=CATALOG_DB, robust=True)


def invalidate_catalog_on_commit():
    """Invalidate cached catalog reads after a successful catalog write."""
    transaction.on_commit(
        lambda: cache.set(CATALOG_REVISION_KEY, uuid4().hex, timeout=None),
        using=CATALOG_DB,
        robust=True,
    )
