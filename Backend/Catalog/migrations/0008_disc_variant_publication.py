from pathlib import Path

from django.db import migrations


SQL_DIR = Path(__file__).parent / "sql"
ORIGINAL_VIEW = "CREATE SQL SECURITY INVOKER VIEW v_kotouc_detail AS"
previous_query = (SQL_DIR / "0002_views.sql").read_text(encoding="utf-8").split(ORIGINAL_VIEW, 1)[1]
reverse_sql = f"CREATE OR REPLACE SQL SECURITY INVOKER VIEW v_kotouc_detail AS{previous_query.split(';', 1)[0]};"


class Migration(migrations.Migration):
    atomic = False
    dependencies = [("Catalog", "0007_manufacturer_publication_default")]
    operations = [
        migrations.RunSQL(
            (SQL_DIR / "0008_disc_variant_publication.sql").read_text(encoding="utf-8"),
            reverse_sql,
        ),
    ]
