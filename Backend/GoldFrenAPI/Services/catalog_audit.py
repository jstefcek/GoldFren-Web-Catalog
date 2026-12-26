from Catalog.models import CatalogAuditEvent
from Components.MySQL import catalog_cursor, fetch_records
from GoldFrenAPI.Repositories.vehicles import PRODUCT_RELATIONS


RECORDS = {
    **{category: (table, "cislo_dilu") for category, (table, _) in PRODUCT_RELATIONS.items()},
    "vozidla": ("d_vozidlo", "oznaceni"),
    "vyrobce": ("d_vyrobce", "nazev"),
}
AUDIT_FIELDS = {"kod", "sortiment", "aktualizoval", "aktualizovano"}


def catalog_snapshot(resource, record_id, *, lock=False):
    """Read the fields saved by catalog writes, locking the parent before an edit."""
    table, _ = RECORDS[resource]
    with catalog_cursor() as cursor:
        suffix = " FOR UPDATE" if lock else ""
        cursor.execute(f"SELECT * FROM {table} WHERE kod = %s{suffix}", (record_id,))
        rows = fetch_records(cursor)
        if not rows:
            return {}
        record = rows[0]
        if resource == "adaptery":
            cursor.execute(
                "SELECT typ_uchyceni, roztec_brzdic FROM d_adapter_attachment WHERE adapter_kod = %s",
                (record_id,),
            )
            for attachment in fetch_records(cursor):
                record.update(attachment)
    return {field.lower(): value for field, value in record.items() if field.lower() not in AUDIT_FIELDS}


def field_changes(before, after):
    """Describe values that differ after the database applies constraints and defaults."""
    return {
        field: {"before": before.get(field), "after": value}
        for field, value in after.items() if before.get(field) != value
    }


def record_catalog_event(actor_id, action, resource, record_id, record, details):
    """Create an event on the same connection as the catalog change."""
    return CatalogAuditEvent.objects.create(
        actor_id=actor_id, action=action, resource=resource, record_id=record_id,
        record_label=str(record.get(RECORDS[resource][1]) or "")[:255], details=details,
    )
