from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("Catalog", "0002_views")]
    operations = [
        migrations.RunSQL(
            """
            CREATE TABLE catalog_import (
                id INT NOT NULL PRIMARY KEY CHECK (id = 1),
                source VARCHAR(16) NOT NULL,
                checksum CHAR(64) NOT NULL,
                next_table INT NOT NULL,
                completed BOOL NOT NULL DEFAULT FALSE
            ) ENGINE=InnoDB
            """,
            "DROP TABLE catalog_import",
        ),
    ]
