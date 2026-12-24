from django.db import migrations

RELATIONSHIPS = (
    "c_vozidlo_adapter",
    "c_vozidlo_prislusenstvi",
    "c_vozidlo_kotouc",
    "c_vozidlo_brzdic",
    "c_vozidlo_desticka",
    "c_vozidlo_hadicka",
    "c_vozidlo_pumpa",
)


class Migration(migrations.Migration):
    atomic = False
    dependencies = [("Catalog", "0003_import_state")]
    operations = [
        migrations.RunSQL(
            f"ALTER TABLE `{table}` MODIFY `aktualizoval` INT DEFAULT NULL COMMENT 'Kdo zaznam aktualizoval'"
        )
        for table in RELATIONSHIPS
    ]
