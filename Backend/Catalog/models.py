from Accounts.models import AuditEvent


class CatalogAuditEvent(AuditEvent):
    """Store activity committed with its record change on the catalog database."""

    class Meta(AuditEvent.Meta):
        db_table = "catalog_audit_event"
