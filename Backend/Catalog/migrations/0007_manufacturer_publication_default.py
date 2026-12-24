from django.db import migrations


class Migration(migrations.Migration):
    atomic = False
    dependencies = [("Catalog", "0006_hose_details")]
    operations = [
        migrations.RunSQL(
            "ALTER TABLE d_vyrobce ALTER COLUMN publikovat SET DEFAULT 1",
            "ALTER TABLE d_vyrobce ALTER COLUMN publikovat SET DEFAULT NULL",
        ),
    ]
