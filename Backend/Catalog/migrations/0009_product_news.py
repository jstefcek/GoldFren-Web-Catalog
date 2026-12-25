from django.db import migrations


PRODUCT_TABLES = (
    "d_adapter", "d_brzdice", "d_desticka", "d_hadicka",
    "d_kotouce", "d_prislusenstvi", "d_pumpa",
)
INDEX = "idx_product_news"


def add_news_flag(apps, schema_editor):
    connection = schema_editor.connection
    for table in PRODUCT_TABLES:
        with connection.cursor() as cursor:
            columns = connection.introspection.get_table_description(cursor, table)
            indexes = connection.introspection.get_constraints(cursor, table)
        changes = []
        if not any(column.name == "is_new" for column in columns):
            changes.append("ADD COLUMN is_new BOOLEAN NOT NULL DEFAULT FALSE")
        if INDEX not in indexes:
            changes.append(f"ADD INDEX {INDEX} (is_new, publikovat)")
        if changes:
            schema_editor.execute(f"ALTER TABLE {table} " + ", ".join(changes))


def remove_news_flag(apps, schema_editor):
    connection = schema_editor.connection
    for table in reversed(PRODUCT_TABLES):
        with connection.cursor() as cursor:
            columns = connection.introspection.get_table_description(cursor, table)
            indexes = connection.introspection.get_constraints(cursor, table)
        changes = []
        if INDEX in indexes:
            changes.append(f"DROP INDEX {INDEX}")
        if any(column.name == "is_new" for column in columns):
            changes.append("DROP COLUMN is_new")
        if changes:
            schema_editor.execute(f"ALTER TABLE {table} " + ", ".join(changes))


class Migration(migrations.Migration):
    atomic = False
    dependencies = [("Catalog", "0008_disc_variant_publication")]
    operations = [migrations.RunPython(add_news_flag, remove_news_flag)]
