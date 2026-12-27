import django.contrib.auth.models
import django.core.serializers.json
import django.db.models.deletion
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models


def create_groups(apps, schema_editor):
    Group = apps.get_model("auth", "Group")
    for name in ("Internal", "External"):
        Group.objects.using(schema_editor.connection.alias).get_or_create(name=name)


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ('auth', '0012_alter_user_first_name_max_length'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.RunPython(
            code=create_groups,
            reverse_code=migrations.RunPython.noop,
        ),
        migrations.CreateModel(
            name='AccountImport',
            fields=[
                ('id', models.PositiveSmallIntegerField(default=1, editable=False, primary_key=True, serialize=False)),
                ('checksum', models.CharField(max_length=64)),
            ],
            options={
                'db_table': 'accounts_accountimport',
            },
        ),
        migrations.CreateModel(
            name='LegacyIdentity',
            fields=[
                ('legacy_id', models.IntegerField(primary_key=True, serialize=False)),
                ('placeholder', models.BooleanField(default=False)),
                ('user', models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'db_table': 'accounts_legacyidentity',
            },
        ),
        migrations.CreateModel(
            name='AccountSignIn',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('signed_in_at', models.DateTimeField()),
                ('ip_address', models.GenericIPAddressField(blank=True, null=True, unpack_ipv4=True)),
                ('user', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, to=settings.AUTH_USER_MODEL)),
            ],
            options={
                'db_table': 'accounts_signin',
                'ordering': ['-signed_in_at', '-pk'],
                'indexes': [models.Index(fields=['user', '-signed_in_at', '-id'], name='accounts_signin_recent')],
            },
        ),
        migrations.CreateModel(
            name='CatalogAccount',
            fields=[
            ],
            options={
                'permissions': (('view_catalog_accounts', 'Can view and export catalog accounts'), ('add_catalog_accounts', 'Can add catalog accounts'), ('change_catalog_accounts', 'Can change catalog accounts'), ('view_catalog_audit', "Can view other catalog users' activity")),
                'proxy': True,
                'default_permissions': (),
                'indexes': [],
                'constraints': [],
            },
            bases=('auth.user',),
            managers=[
                ('objects', django.contrib.auth.models.UserManager()),
            ],
        ),
        migrations.CreateModel(
            name='AccountAuditEvent',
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
                'db_table': 'accounts_audit_event',
                'abstract': False,
                'indexes': [
                    models.Index(fields=['actor_id', '-occurred_at', '-id'], name='accounts_audit_actor_time'),
                    models.Index(fields=['-occurred_at', '-id'], name='accounts_audit_time'),
                ],
            },
        ),
    ]
