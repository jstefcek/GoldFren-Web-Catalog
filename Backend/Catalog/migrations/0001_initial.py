from pathlib import Path

import django.core.serializers.json
import django.utils.timezone
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True
    atomic = False
    dependencies = []
    operations = [
        migrations.RunSQL((Path(__file__).parent / "sql" / "initial.sql").read_text(encoding="utf-8")),
        migrations.CreateModel(
            name='CatalogAuditEvent',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('actor_id', models.PositiveIntegerField()),
                ('occurred_at', models.DateTimeField(default=django.utils.timezone.now)),
                ('action', models.CharField(max_length=32)),
                ('resource', models.CharField(blank=True, max_length=24)),
                ('record_id', models.PositiveIntegerField(null=True)),
                ('record_label', models.CharField(blank=True, max_length=255)),
                ('details', models.JSONField(default=dict, encoder=django.core.serializers.json.DjangoJSONEncoder)),
            ],
            options={
                'db_table': 'catalog_audit_event',
                'abstract': False,
                'indexes': [models.Index(fields=['actor_id', '-occurred_at', '-id'], name='catalog_audit_actor_time'),
                            models.Index(fields=['-occurred_at', '-id'], name='catalog_audit_time')],
            },
        ),
    ]
