from pathlib import Path

from django.db import migrations


class Migration(migrations.Migration):
    atomic = False
    dependencies = [("Catalog", "0005_adapter_attachment_shared_key")]
    operations = [
        migrations.RunSQL(
            (Path(__file__).parent / "sql" / "0006_hose_details.sql").read_text(encoding="utf-8"),
        ),
    ]
