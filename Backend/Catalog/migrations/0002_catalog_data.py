from django.db import migrations

from Catalog.seed_v1 import install_repository


def load_catalog(apps, schema_editor):
    install_repository(schema_editor.connection, accept_snapshot=True)


class Migration(migrations.Migration):
    atomic = False
    dependencies = [("Catalog", "0001_initial")]
    operations = [migrations.RunPython(load_catalog)]
