from pathlib import Path

from django.db import migrations


class Migration(migrations.Migration):
    initial = True
    atomic = False
    dependencies = []
    operations = [
        migrations.RunSQL((Path(__file__).parent / "sql" / "0001_tables.sql").read_text(encoding="utf-8")),
    ]
