from pathlib import Path

from django.db import migrations


class Migration(migrations.Migration):
    atomic = False
    dependencies = [("Catalog", "0001_tables")]
    operations = [
        migrations.RunSQL((Path(__file__).parent / "sql" / "0002_views.sql").read_text(encoding="utf-8")),
    ]
