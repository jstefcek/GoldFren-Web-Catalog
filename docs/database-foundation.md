# GoldFren V2.0 database runbook

## Clean development installation

Run from the repository root.

```sh
docker compose --env-file .env.dev -f docker-compose.dev.yaml up
```

[docker-compose.dev.yaml](../docker-compose.dev.yaml) starts MySQL on a private network, runs migrations, and loads the repository dataset once. Open [http://localhost](http://localhost). Nginx and Vite bind to loopback. Development serves the local `Backend/GoldFren_Media` tree if present.

A local `.env.dev` is optional. Omit `--env-file .env.dev` when using defaults. See [the example](../.env.example) for settings. Development defaults apply to its own MySQL volume only. If that volume was initialized with custom passwords, set the corresponding `GOLDFREN_DEV_MYSQL_<ROLE>_PASSWORD` variables to those values. Set `GOLDFREN_WEB_PORT` when port 80 is already in use.

Production uses `docker compose --env-file .env.prod -f docker-compose.prod.yaml` with BuildKit enabled. Compose builds the Django admin assets from the backend image and packages them with the React build and server configuration in the Nginx image. Rebuild Nginx when its configuration, Vite settings, or Django static dependencies change. Leave `VITE_API_URL` empty to use the site's HTTPS origin. Both files default to project name `goldfren`. Give the rehearsal a unique project name and use an isolated host or override both published ports. Keep the existing deployment and its volumes available for rollback.

Before starting Nginx, confirm that `nginx/certbot/conf/live/catalog.goldfren.cz/` contains a readable `fullchain.pem` and `privkey.pem`, with valid symlinks to the Certbot archive. The certificate must cover the HTTPS hostnames served by the site. Nginx mounts the certificate tree and challenge webroot read-only. Use `dc logs backend nginx goldfren_mysql` for production logs. The backend health check sends a local HTTP request that exercises both database aliases. Startup also verifies that the production catalog and account imports are complete.

The three GoldFren MySQL accounts have these scopes:

| Account | Scope |
| --- | --- |
| `goldfren_root` | Socket-local administration. The initializer renames the MySQL bootstrap administrator after initialization. |
| `goldfren_migration` | Schema and data changes in the two application databases. |
| `goldfren_data` | Runtime reads and writes in both application databases, plus catalog view metadata for backups. |

The runtime credential covers both schemas. Django still routes core and catalog queries through their respective aliases. `Docker/mysql/01-goldfren.sh` provisions a fresh volume and `Docker/mysql/backup.sh` runs the optional backup job. An existing database retains its existing logins until an administrator changes them. Rehearse on a fresh volume or migrate the accounts explicitly without deleting the original volume.

The one-shot job uses the backend image and a direct connection. It takes a server-wide MySQL advisory lock, applies migrations to each alias, then checks the physical schema and views. Django records the migration graph on each alias and the router controls which operations execute there. The backend waits for job success and checks its configured runtime route before starting. Production also requires a completed snapshot import and an active Internal superuser.

## Automatic TLS reload after renewal

On the Linux production host, install the systemd units once from the deployed checkout. The unit instance identifies the checkout by its absolute path. If production uses a custom Compose project name, set `COMPOSE_PROJECT_NAME` in `.env.prod` so the watcher and deployment use the same project.

```sh
checkout=$(pwd -P)
watch_unit=$(systemd-escape --path --template=goldfren-nginx-reload@.path "$checkout")
reload_unit=$(systemd-escape --path --template=goldfren-nginx-reload@.service "$checkout")

sudo install -d -m 0700 nginx/certbot/reload
sudo install -D -m 0755 Docker/certbot/reload-nginx.sh /usr/local/libexec/goldfren-reload-nginx
sudo install -m 0644 Docker/certbot/goldfren-nginx-reload@.path Docker/certbot/goldfren-nginx-reload@.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now "$watch_unit"
docker compose --env-file .env.prod -f docker-compose.prod.yaml up -d --no-deps certbot
```

Certbot writes a marker after renewing the certificate lineage that Nginx serves. The host checks `nginx -t`, sends a graceful reload, and removes the markers it processed. A failed check or reload leaves the markers queued and systemd retries after one minute. Docker control stays on the host.

To exercise the notification and reload using the current certificate, invoke the hook manually and check the service journal. This does not request or renew a certificate.

```sh
docker compose --env-file .env.prod -f docker-compose.prod.yaml exec -T certbot \
  env RENEWED_LINEAGE=/etc/letsencrypt/live/catalog.goldfren.cz \
  /bin/sh /usr/local/libexec/goldfren-mark-renewal
sudo journalctl -u "$reload_unit" -n 20 --no-pager
```

## Baseline and production installation

1. On the deployed stack, record the application revision, `SELECT VERSION(), @@sql_mode, @@collation_server, @@global.time_zone, @@session.time_zone, @@lower_case_table_names`, database names and mounted volume names. Save `SHOW CREATE TABLE` and `SHOW CREATE VIEW` privately, along with `information_schema.STATISTICS`, `KEY_COLUMN_USAGE`, `VIEWS` and `TABLES.AUTO_INCREMENT`. Compare with the [repository SQL](../SQL/) and the [Django migrations](../Backend/Catalog/migrations/). Document rows, IDs, published counts, variant and position joins, names in Czech, German and English, account groups, permissions and external integrations. Review reference rows by `kod` and view configuration by `(sortiment, attribut)`, including differing labels, publication flags and duplicates.
2. Record pre-cutover latency, response bytes, SQL round trips and initial browser transfers for search, vehicles, brake discs, login and an admin edit. Pause writes, imports and uploads for the final logical snapshot. Capture both legacy schemas and matching media using the source-version tools. Store checksums, off-host copies, expiry, downtime and recovery point with the operator and rollback approver in the private release record. Rehearse restore and representative reads and login on a separate project.
3. Reconcile source differences on a frozen restore, preserving extra data in the protected original backup and accounting for it in the new schema if required. Validate foreign keys and fixture dependencies. Use the existing deployment and database connection to export accounts and admin history, including inactive accounts and hashes. If the restored source is MySQL 8.0, use a separate logical restore on MySQL 8.4 for the Django 6.1 export. The fixture and ownership records belong on a protected temporary mount.
4. Set `GOLDFREN_MYSQL_ROOT_PASSWORD`, `GOLDFREN_MYSQL_MIGRATION_PASSWORD`, `GOLDFREN_MYSQL_DATA_PASSWORD` and a new `GOLDFREN_DJANGO_SECRET_KEY` in `.env.prod`. Generate each value independently with `openssl rand -hex 32`. Keep the file private with mode 0600 and set site settings such as the public `VITE_API_URL`. Docker Compose mounts values from this one file only in services that use them. Copy matching uploaded media to the **new** `goldfren_media` volume while the new application is offline. Keep the source writable until the agreed final synchronization.
5. Build and start the migration job with `dc` pointed at the production Compose and environment files. Perform these explicit imports. Later deployment jobs run schema migrations only.

Export the source catalog from a frozen, isolated legacy restore. Give the export reader SELECT access to its catalog only and connect from an isolated network with TLS. Supply the actual source hostname and reader account. For an already migrated catalog, `export_catalog` without legacy flags reads the selected catalog alias.

```sh
dc run --rm -v "$PRIVATE_WORK:/transfer" goldfren_migration \
  python manage.py export_catalog /transfer/catalog \
  --legacy-host "$LEGACY_RESTORE_HOST" --legacy-user "$LEGACY_READER" \
  --legacy-password-file /transfer/legacy-reader-password
```

The snapshot contains the 26 required catalog tables and includes either supported hose-detail table if present in the source. It stores primary-key-ordered rows with row counts, source column metadata, SHA-256 checksums and next IDs. Export stops on unexpected tables or missing required tables. The importer validates types through MySQL, checks table shape, re-hashes the target rows and requires the source next ID for generated keys. Stable-key conflicts on a populated destination stop installation before any row is overwritten. The approved production source owns reference and configuration rows, including local administrator edits. Repository initialization loads the corresponding `SQL/004–029` data only as an explicit development install. [The version 1 manifest](../Backend/Catalog/repository-v1.json) pins its reference, configuration, and product files.

On the frozen **legacy** environment, use its Django default alias for this command and redirect output to a protected file.

```sh
python manage.py dumpdata auth.group auth.user admin.logentry \
  --database default --natural-foreign --all > /protected/accounts.json
```

Use a JSON object in `ownership.json`. Its keys are legacy numeric IDs as strings. Retained fixture users are mapped automatically to their original IDs. For other historical IDs, specify the approved replacement account ID from the fixture, or use `null` to create an inactive, passwordless historical placeholder at the original ID. The account import preserves established password hashes, recorded flags, group memberships, and permissions identified by codename, app and model. It resolves admin log content types and actors before committing. The catalog import applies the approved map to `aktualizoval` and `vytvoril` and stops on an unmapped ID. Reconcile legacy account records and external credentials out of band. New accounts should receive a validated password through a secure activation or reset procedure.

```sh
dc() { docker compose --env-file .env.prod -f docker-compose.prod.yaml "$@"; }
dc config --quiet
dc build goldfren_mysql goldfren_migration
dc up goldfren_migration --exit-code-from goldfren_migration
dc run --rm -v "$PRIVATE_WORK:/transfer:ro" goldfren_migration \
  python manage.py import_accounts /transfer/accounts.json --ownership /transfer/ownership.json
dc run --rm -v "$PRIVATE_WORK:/transfer:ro" goldfren_migration \
  python manage.py import_catalog --snapshot /transfer/catalog
# Approved for the missing front-disc vector in the October 10 snapshot.
dc run --rm goldfren_migration python manage.py clear_missing_219_003f_vector
dc run --rm goldfren_migration python manage.py provision_superuser "$ADMIN_USERNAME"
dc up -d --build
```

Run the front-disc repair only if the final snapshot still has the same missing reference. The command checks the product ID, part number and assigned filename. The superuser prompt validates the password and creates a new Internal account after reserving historical IDs. Development can use the same commands with an empty fixture and an explicitly approved placeholder map for repository IDs 1–3. Accounts with both groups receive Internal access. Active superusers can sign in without a group assignment, and ordinary users with neither group receive HTTP 401. Account and catalog import reruns accept the identical source and preserve subsequent changes. A different source requires reconciliation and a clean target.

Before switching traffic, compare the copied media with the verified source archive and resolve catalog references:

```sh
dc run --rm -v "$VERIFIED_EXTRACTED_MEDIA:/source-media:ro" backend \
  python manage.py audit_media --source /source-media
```

Add `--details` and redirect output to protected storage to see the paths behind any reported counts. Confirm representative product and vehicle reads, variants, publication totals, relation counts, and media URLs through Nginx. Use the [release checklist](migration-plan.md#release-checklist) before switching traffic. Rotate the exposed legacy database credential on the old installation, remove its grants when it retires, and update any authorized integrations still using it. Confirm the production role policy and verify publication and upload permissions as described in [Phase 7](migration-plan.md#phase-7).

## Backup, restore and recovery

For a matching V2.0 database and media snapshot, pause migrations, edits and uploads. The backup service connects directly as `goldfren_data` and uses SELECT and SHOW VIEW. The schema contains no triggers, events, or masking policies. Use an existing protected output directory and keep the dump, media and checksums together.

```sh
dc --profile backup run --rm -v "$PRIVATE_BACKUP:/backup" goldfren_backup
```

Verify the resulting `SHA256SUMS`, retain encrypted off-host copies, and periodically rehearse a restore. In a separate Compose project with its own secrets, initialize only MySQL, then stream the verified dump into that instance. The initializer creates the account used as view definer. Restore the verified media archive into the same project's `goldfren_media` volume before starting the application.

```sh
restore() {
  docker compose --env-file "$RESTORE_ENV" -f docker-compose.prod.yaml -p "$RESTORE_PROJECT" "$@"
}
restore up -d --build --wait goldfren_mysql
gzip -dc "$APPROVED_SNAPSHOT/databases.sql.gz" |
  restore exec -T goldfren_mysql bash -ec 'MYSQL_PWD=$(cat /run/secrets/mysql_root) mysql -ugoldfren_root'
restore run --rm --no-deps -v "$APPROVED_SNAPSHOT:/snapshot:ro" \
  -v "${RESTORE_PROJECT}_goldfren_media:/restore-media" --entrypoint /bin/bash \
  goldfren_backup -ec 'tar -xzf /snapshot/media.tar.gz -C /restore-media'
```

Run the migration validation job after restoring both files. For failed initial table or view DDL, restore the pre-job backup or recreate the disposable V2 database and rerun. MySQL commits DDL independently of Django's migration history. An interrupted relationship ID widening can rerun safely because each ALTER converges on the same column definition. Attachment key conversion replaces its FK in a single ALTER. For a failed dataset batch, correct the target failure and rerun the identical verified snapshot. The table transaction couples the inserts and checkpoint. If the approved dataset itself changes, start again with a fresh target. Keep the original application available until final verification. After accepting writes on V2.0, reconcile the writes before redirecting traffic back to the original database.

## Schema choices and connection routing

- MySQL uses UTC, `utf8mb4_0900_ai_ci`, case-sensitive database and table identifiers, and explicit strict SQL modes. The Django application timezone remains Europe/Prague.
- Migration `0004` widens the seven relationship editor IDs to signed `INT`, matching the built-in Django user key. The value 32768 and higher can be stored without truncation. Historical user references cross aliases and use the explicit ownership map.
- Migration `0006` preserves the known hose-detail schemas for snapshots that contain them. Migration `0007` aligns the manufacturer publication default with production without changing saved flags. See [the October production reconciliation](production-reconciliation.md).
- Migration `0005` makes `d_adapter_attachment.adapter_kod` a shared primary and foreign key with no independent sequence. Adapter creation binds the generated parent ID and writes the pair in one catalog transaction. All existing attachment IDs and relationships are retained. The rest of the reviewed primary keys and indexes are carried forward.
- Direct TLS connections are the production default. Local runserver uses a connection lifetime of 0. The two synchronous production Gunicorn workers use 60 seconds with health checks and a 300-second MySQL idle timeout. Gunicorn closes parent connections before each fork.
- The optional `router` profile uses MySQL Router 26.10.0 on amd64, TCP classic protocol, TLS on both hops, up to 32 frontend connections, and up to 8 idle server connections for 30 seconds. Set `GOLDFREN_DB_ROUTE_HOST=mysql-router` and `GOLDFREN_DB_ROUTE_PORT=6446` and start `goldfren_router` with that profile before recreating the backend. Install its certificate and key as `router-cert.pem` and `router-key.pem` in `GOLDFREN_ROUTER_TLS_DIR`. The defaults are `.secrets/dev` and `.secrets/prod`. For CA and hostname verification by Django, mount a trusted CA file in the backend and set `GOLDFREN_DB_SSL_CA` to its container path. The default private-network configuration requires encrypted transport. Choose direct routing by resetting the host and port to `goldfren_mysql:3306` and recreating the backend.
- One active connection per worker and alias is Django connection reuse. Router can reuse eligible server connections across application client sessions. Compare error rate, connection counts and latency at production concurrency before enabling Router there. Migrations and backups always connect directly.

## Local verification record

- The pinned MySQL image index digest is `sha256:5f4a2cb7e07ec00c119d129fea05b4f6013017ff1967eec9754c33dbb076be96`. The rehearsal used the ARM64 server, Python 3.15.2, Django 6.1.3, mysqlclient 2.3.1 and MariaDB Connector/C 3.4.9.
- The local 8.4.11 logical backup restored in about 1.6 seconds with a locked placeholder for the legacy view definer. The restored catalog contains 28 tables and 15 views. It has two extra hose tables with 2,420 and 8,690 rows, no `v_vozidlo_adapter`, and four more vehicle rows than the repository dataset. Its available core dump contains two base tables and lacks user group assignments and admin history. The deployed installation and its matching media require a complete baseline before cutover.
- MySQL started with empty application schemas and retained data after restart. A deliberate schema drift blocked backend startup, and a competing migration was rejected while the advisory lock was held. Repeated migrations applied no changes. The development Nginx smoke test served React and proxied a brake-disc request. The repository install loaded 92,215 rows across 26 tables. A production-style import resumed after a deliberate insert failure, preserved representative ownership, admin history and permissions, and left a subsequent configuration edit in place. Six representative login cases passed with rehearsal accounts, including Internal, External, mixed-group, ungrouped, inactive and new superuser.
- On 24 brake-disc requests at concurrency eight, both paths returned identical HTTP 200 responses of 8,803 bytes. Direct reuse measured 28.7 ms median and 151.7 ms p95. Router measured 34.3 ms median and 153.0 ms p95. Both paths ended with two idle catalog sessions. The Router path returned the same response after a MySQL restart. MySQL global connection counters rose by three and one respectively, including the monitoring connection. TLS, blocked runtime DDL, insert IDs, session isolation and rollback were exercised on both paths. The original rehearsal used separate runtime accounts to verify cross-schema denial before the switch to a shared runtime credential. MySQL preserved Czech and English text and the expected German accent sort, and rejected a wrong-case table identifier. This small, local sample supports keeping direct reuse as the default.
- A fresh install with the three-account setup verified the socket-local administrator, migration grants, runtime DDL denial, backup, production snapshot import and restart.
- A logical backup of both V2.0 schemas and matching fixture media verified against its checksums and restored to a separate project. The restored disc view, admin history and configuration edit matched.
- Production account sign-in, actual data and media reconciliation, off-host retention, and production timing and rollback sign-off are pending.

## Production stack rehearsal with repository data

- On 2026-12-25, the development and production Compose images built locally. The production rehearsal used ARM64, disposable MySQL 9.7.4.1, a catalog snapshot exported from the repository dataset, a test Internal superuser and a local test certificate.
- All 47 Django tests passed. Nginx served the HTTP challenge path, HTTPS over HTTP/2, compressed static assets, the framed search page, Django admin assets, the paginated API and a test media upload. Django's deploy check reported only its HSTS and HTTPS redirect warnings. The rehearsal verified both controls at Nginx.
- Chrome verified a public product deep link, the React admin sign-in and refresh flow, and recovery after a missing lazy JavaScript chunk. Initial compressed JS and CSS in the Vite entry's static dependency graph dropped from 285 KB to 270 KB.
- Django readiness returned HTTP 503 during a MySQL stop and 204 after MySQL recovered. Nginx reached a replacement backend at a new Docker IP without restarting. Development Nginx also served Vite, the paginated API and Django admin assets.
- The production backup job generated checksums that verified for both database dumps and the archive containing the test upload.
- Repeat the release checks against the approved production snapshot and deployment settings before switching traffic. [Release checklist](migration-plan.md#release-checklist)
