from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("Accounts", "0001_access_groups"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="AccountImport",
            fields=[
                ("id", models.PositiveSmallIntegerField(default=1, editable=False, primary_key=True, serialize=False)),
                ("checksum", models.CharField(max_length=64)),
            ],
            options={"db_table": "accounts_accountimport"},
        ),
        migrations.CreateModel(
            name="LegacyIdentity",
            fields=[
                ("legacy_id", models.IntegerField(primary_key=True, serialize=False)),
                ("placeholder", models.BooleanField(default=False)),
                ("user", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, to=settings.AUTH_USER_MODEL)),
            ],
            options={"db_table": "accounts_legacyidentity"},
        ),
    ]
