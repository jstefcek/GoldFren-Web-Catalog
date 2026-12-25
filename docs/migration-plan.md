# GoldFren Web Catalog migration plan

**Goal** — Rebuild GoldFren on a clean MySQL 9.7 LTS installation, preserve catalog records and account history, and make future SQL changes repeatable. Keep raw SQL for catalog queries. Migrate the API and frontend in separate releases so database issues can be isolated.

**Starting point** — `main` at `05a9068`, reviewed on 2026-12-24. The working branch is `dev-web-refactor`. This document tracks planned work. The repository snapshot and the live database may differ.

**Current status** — Local verification passed on `93f55eb`. The October 10 backup rehearsal is the latest recorded rehearsal with production data. Prepare and rehearse the selected release revision on an isolated copy before the live cutover. See [current branch verification](#current-branch-verification) and the [production release checklist](#release-checklist).

## Progress tracker

Check a task after verifying it. Check a phase here only when its completion criteria pass. Add a link to the PR, test report or restore record beside the phase. Keep credentials, personal data and database dumps out of this file and Git.

### V2.0 — Database foundation · 9–17 days

The foundation is running locally and has passed an isolated production rehearsal using the October 10, 2026 backup. The live cutover is pending. See the [V2.0 runbook and verification record](database-foundation.md) and [production snapshot reconciliation](production-reconciliation.md).

- [ ] [Phase 0 — Baseline and recovery](#phase-0) · 1–2 days · Live baseline and recovery sign-off pending
- [x] [Phase 1 — Clean MySQL 9.7 installation](#phase-1) · 1–2 days · [Local verification](database-foundation.md#local-verification-record)
- [x] [Phase 2 — Django migration service](#phase-2) · 2–4 days · [Local verification](database-foundation.md#local-verification-record)
- [x] [Phase 3 — Catalog structure and data](#phase-3) · 2–4 days · [Snapshot verification](production-reconciliation.md)
- [ ] [Phase 4 — Accounts and historical ownership](#phase-4) · 1–2 days · [Snapshot verification](production-reconciliation.md) · Live inventory and sign-in checks pending
- [x] [Phase 5 — Raw SQL connections and pooling](#phase-5) · 2–3 days · [Local verification](database-foundation.md#local-verification-record)

### V2.1 — Backend modernization · 9–16 days

Transactional vehicle assignments and adapter edits, catalog visibility controls, media upload controls, delegated account management, and the [versioned API and CSV exports](#brake-disc-pagination) are implemented. Confirm the production role policy and permissions during release preparation. Phase 8 performance tuning and legacy API retirement can continue independently of the V2.0 cutover. See the [backend verification record](#v21-verification).

- [ ] [Phase 6 — Repositories and transactions](#phase-6) · 3–5 days
- [ ] [Phase 7 — Authentication and authorization](#phase-7) · 2–4 days
- [ ] [Phase 8 — Server-side pagination and SQL performance](#phase-8) · 4–7 days

### V2.2 — Frontend loading and data fetching · 3–7 days

- [ ] [Phase 9 — Separate administration](#phase-9) · 1–3 days · Routes and lazy loading implemented, browser verification pending
- [ ] [Phase 10 — TanStack Query](#phase-10) · 2–4 days · Public and admin grids migrated, invalidation and browser verification pending

### V2.3 — Data grids and release validation · 8–15 days

- [ ] [Phase 11 — TanStack Table and shadcn/ui](#phase-11) · 5–10 days · Grid rollout complete, browser workflow and export checks pending
- [ ] [Phase 12 — CI, production cutover and recovery](#phase-12) · 3–5 days

### Follow-up work

- [ ] [Phase 13 — Further modernization](#phase-13) · ongoing

The original estimate of **29–55 developer days** covers phases 0–12. Apply the [release checklist](#release-checklist) to each production release, including the first database cutover. Keep the existing React application and API response formats working throughout V2.0.

## V2.0 verification and cutover

| Environment | Compose file | Environment file |
| --- | --- | --- |
| Development | [docker-compose.dev.yaml](../docker-compose.dev.yaml) | `.env.dev` (optional with local defaults) |
| Production | [docker-compose.prod.yaml](../docker-compose.prod.yaml) | `.env.prod` |

Both Compose files use project name `goldfren`. Use a unique project name and fresh volumes for the rehearsal. Production Compose publishes ports 80 and 443. Use an isolated host or override those bindings with free ports when rehearsing alongside the existing deployment. [.env.example](../.env.example) lists the settings.

```sh
docker compose --env-file .env.dev -f docker-compose.dev.yaml up
docker compose --env-file .env.prod -f docker-compose.prod.yaml config --quiet
```

### Foundation and October snapshot verification

- MySQL 9.7.4.1 bootstrapped on fresh volumes and retained its data and accounts after restart. The only GoldFren MySQL accounts are the socket-local `goldfren_root`, the schema-scoped `goldfren_migration`, and `goldfren_data` for runtime access and backups. Runtime DDL and access to MySQL's system schema were denied.
- The one-shot job migrated both Django aliases. A repeated run applied no additional migrations, a concurrent run was rejected, and an intentionally failed migration blocked backend startup. An interrupted catalog import resumed from its saved checkpoint.
- The October 10 production backup imported 92,215 rows across 26 source tables. All 16 views matched before the approved media repair. The two hose-detail tables were absent from that source and are empty in the production rehearsal. A repeated deployment preserved a test configuration edit.
- The rehearsal preserved four users, their group memberships, flags and password hashes, and ten admin history entries. Every historical catalog editor ID resolved to a retained account. Ten automated tests passed, including the narrow guard on the approved front-disc repair.
- All 1,467 supplied media files matched their copies by checksum. After clearing the missing vector reference for front disc `219-003F`, all 1,422 catalog references resolved. The production Nginx rehearsal served the React build, the repaired disc response and the rear-disc SVG.
- The backup job produced a verified database and media archive. An isolated restore was rehearsed. Direct TLS remains the production default after the direct-versus-Router comparison.

### Current branch verification

Verified on `dev-web-refactor` at `93f55eb` using disposable MySQL 9.7.4.1. The test suite used fixtures, and the upgrade check used the repository dataset. See the [production release checklist](#release-checklist) for the live baseline, fresh rehearsal and cutover checks.

- [x] Run all 47 tests with `python manage.py test Catalog Catalog.tests.mysql_contracts Catalog.tests.mysql_accounts --noinput`. Django created and removed both test schemas on the isolated MySQL instance.
- [x] Load the repository dataset at catalog migration `0008` and upgrade to `0009`. The upgrade preserved a test publication edit and defaulted the new product news flag to false on the edited record. A second migration run applied no changes and an import rerun recognized the installed dataset.
- [x] Validate both Compose configurations with `config --quiet` and build the frontend with `npm run build`.
- [x] Run `npm run lint`. It reported zero errors and one Fast Refresh warning for `useAuth` in [authContext.jsx](../Frontend/src/services/authContext.jsx).

## Target architecture

| Component | Responsibility |
| --- | --- |
| Nginx and React | Public catalog, login and separately loaded admin routes |
| Django REST Framework | Authentication, authorization, validation and versioned API responses |
| Services and repositories | Business transactions and parameterized raw SQL using Django cursors |
| Django `default` database | `goldfren_core` for users, groups, permissions, sessions and admin history |
| Django `catalog` database | `goldfren_data` for products, vehicles, relationships and views |
| MySQL Router | Pool eligible application connections after validation against direct connections |
| One-shot migration service | Use the backend image to migrate both databases directly and validate the result |
| Backup service | Protect both databases and uploaded media, with tested restoration |

The migration service connects directly to MySQL. Application requests use Django-managed connections, with a configurable route through MySQL Router. Django's database router selects the database alias for each app. MySQL Router handles network connections. Each database keeps its own migration history.

<a id="phase-0"></a>
## Phase 0 — Baseline and recovery

- [ ] Record the deployed application revision, exact MySQL version, database names, SQL modes, collations, time zone and volume names.
- [ ] Compare the final live tables, views, indexes, foreign keys, view definers and auto-increment values with the [versioned schema](../Backend/Catalog/migrations/). The October snapshot comparison is recorded in the [reconciliation report](production-reconciliation.md).
- [ ] Capture row counts, key ranges, publication totals, representative product variants, vehicle relationships and account ownership. Record expected differences between environments.
- [ ] Take consistent logical backups of both databases and a matching copy of uploaded media. Protect all copies, record checksums and verify retention and off-host storage.
- [ ] Restore the backups in isolation. Record restore time, acceptable downtime, recovery point and who can approve a cutover or rollback.
- [ ] Capture production-like timings, response sizes, query counts and initial browser downloads for catalog search, vehicles, brake discs, login and admin edits.
- [x] Prioritize the committed database credential, root application access, upload permissions and unpublished-record visibility. Track implementation and production sign-off in [Phase 1](#phase-1) and [Phase 7](#phase-7).

**Complete when** a restored copy passes representative reads and login checks, and the original installation remains available.

<a id="phase-1"></a>
## Phase 1 — Clean MySQL 9.7 installation

- [x] Verify and pin the approved 9.7 LTS security patch in both Compose environments. The reviewed target is `mysql:9.7.4.1`. Record the image digest and test the Django, Python and mysqlclient combination.
- [x] Create a separate Compose project or isolated database service with a new named volume. Keep the legacy database volume available to the old stack.
- [x] Configure `utf8mb4`, compatible collations, SQL modes and time zone. Test accented names, case-sensitive identifiers and representative sort order.
- [x] Limit initial setup to creating the two databases, database accounts and grants. Remove the full catalog SQL directory from automatic entrypoint execution in the new environment.
- [x] Supply the new stack's database credentials through Compose secrets.
- [ ] Rotate or retire the exposed legacy database credential and verify that dependent integrations use approved credentials.
- [x] Reserve `goldfren_root` for local administration. Separate the migration account from the application and backup account. Verify the runtime account cannot change schemas or grant privileges.
- [x] Add an authenticated readiness check and confirm the application can reach MySQL over the private Docker network.

The [MySQL initializer](../Docker/mysql/01-goldfren.sh) provisions databases, grants and the socket-local administrator when a new volume is created. A clean install is when it is needed. The [backup script](../Docker/mysql/backup.sh) is used only by the optional `backup` profile and is needed for the documented database and media backup workflow.

**Complete when** a fresh volume starts with both application databases empty and the correct access boundaries. Restarting preserves the volume.

<a id="phase-2"></a>
## Phase 2 — Django migration service

- [x] Configure `default` and `catalog` in [Django settings](../Backend/goldfren/settings.py). Introduce migration-enabled `Accounts` and `Catalog` apps and review the current `GoldFrenAPI` migration exclusion.
- [x] Implement and test Django database routing. Keep authentication, content types, admin and sessions together. Route catalog schema changes exclusively to `catalog`, including operations without a model name.
- [x] Use Django's built-in migrations for core tables, `RunSQL` for catalog DDL and views, and `RunPython` or `RunSQL` for versioned data changes. Keep referenced SQL files immutable after release.
- [x] Add a one-shot `goldfren_migration` service using the backend image in [development](../docker-compose.dev.yaml) and [production](../docker-compose.prod.yaml). Give only the job migration credentials.
- [x] Run one migration job per deployment after MySQL is ready. Apply migrations per alias, run the selected installation steps, validate schema and data, then exit with a meaningful status.
- [x] Gate backend startup on successful completion and the selected database route being healthy. Remove duplicate migration execution from the development server startup.
- [x] Prevent concurrent migration runs. Record applied versions and failures. Give each non-reversible MySQL schema change a tested repair or restore procedure.
- [x] Test an empty installation, an upgrade, an unchanged second run and a deliberately failed migration in a disposable environment. Inspect physical tables as well as migration history.

**Complete when** a failed job blocks the new backend, a repeated job changes nothing, and both databases contain only their intended application objects.

<a id="phase-3"></a>
## Phase 3 — Catalog structure and data

### Map the legacy SQL files

| Legacy SQL sequence | Destination |
| --- | --- |
| 001 and 030 | Retired. Infrastructure setup and secret-backed MySQL account provisioning |
| 002 | Retired. Versioned schema migrations in foreign-key dependency order |
| 003 | Retired. Versioned product and vehicle view definitions |
| 004–005, 008–009, 011, 019–020 | Reference data for categories, types and positions |
| 013 | Versioned view configuration with explicit handling of local overrides |
| 006–007, 010, 012, 014–018, 021–029 | Initial product, manufacturer, vehicle, attachment, relationship and variant import |

- [x] Split the verified baseline into reference tables, products, vehicles, relationship tables, views, reference rows and configuration. Preserve existing names, keys, constraints and publication behavior.
- [x] Verify all 26 catalog tables and 16 views from the reviewed snapshot. Document intentional changes discovered in phase 0 separately from Django bookkeeping tables.
- [x] Resolve the unqualified target in [020_subkategorie.sql](../SQL/020_subkategorie.sql). Remove accidental dependencies on the connection's default schema and legacy view definers.
- [x] Build an explicit, resumable import command with source checksums, batch counts and duplicate protection. Preserve IDs and load parent records before dependent rows.
- [x] Reconcile reference and configuration rows against the October production snapshot by stable key. Flag conflicts for review and preserve administrator edits. Ensure each row has a single import owner.
- [x] Verify counts, ID ranges, next IDs, foreign keys, variant visibility, relationship counts, view results and Czech, German and English text in rehearsal. Verify media references after copying the supplied uploads.
- [x] Confirm ordinary deployments cannot replay the initial import or overwrite catalog edits.

### Installation modes

| Mode | Data source and behavior |
| --- | --- |
| New development environment | Create schema through migrations and load the repository dataset once through the development migration job |
| New production environment | Create schema through migrations, then import verified production data and matching media. Exclude source DDL and migration history |
| Existing migrated environment | Apply only outstanding migrations and explicit versioned data changes |

**Complete when** each fresh install matches its selected dataset and a second deployment preserves a test edit.

<a id="phase-4"></a>
## Phase 4 — Accounts and historical ownership

The October snapshot rehearsal preserved four users, both groups, four Internal memberships and ten admin history entries. Ownership mappings covered every catalog editor ID. See the [account import runbook](database-foundation.md#baseline-and-production-installation).

- [ ] Inventory live Django users, group membership, permissions, active flags, staff status, superusers, external integrations and historical user references.
- [x] Create `Internal` and `External` groups through an idempotent data migration. Preserve the existing [login contract](../Backend/GoldFrenAPI/Authentication/Auth_Serializers.py). Define how to handle users in both groups or neither.
- [x] Implement the controlled account import with preserved IDs, approved legacy owner mappings, natural-key permissions, password hashes and admin history. Verify these against the October snapshot.
- [x] Provide a secure Internal superuser provisioning command and verify sign-in with a rehearsal account.
- [x] Verify a rerun cannot duplicate accounts, reset passwords, reactivate disabled users or silently elevate permissions.
- [ ] Reconcile the final snapshot's ownership and permissions, including `aktualizoval` and Django admin history. Resolve or document unmatched legacy identities.
- [ ] Provision the production Internal superuser, verify sign-in with representative retained accounts, and confirm the session reset and external credential changes. Use secure activation or password reset for replacement accounts.

**Complete when** the new superuser and representative existing users can sign in with their intended permissions, and historical edits still identify the correct people.

<a id="phase-5"></a>
## Phase 5 — Raw SQL connections and pooling

- [x] Replace manual connections in [MySQL.py](../Backend/Components/MySQL.py), [Service_utils.py](../Backend/GoldFrenAPI/Services/Service_utils.py) and [count helpers](../Backend/GoldFrenAPI/utils/utils.py) with Django-managed cursors on the correct database alias.
- [x] Keep parameterized raw SQL, SQL views and dictionary-shaped results. Close cursors after use and let Django manage connection lifetime. Test decimals, dates, nulls and generated IDs.
- [x] Establish a direct-connection baseline under [Gunicorn's two synchronous workers](../Backend/gunicorn.conf.py). Start with `CONN_MAX_AGE=60` in production, below the MySQL idle timeout, and `0` for local runserver. Enable connection health checks.
- [x] Test a configurable MySQL Router service with a compatible pinned release, classic protocol, supported TLS settings, connection sharing, bounded idle connections and timeouts. Keep migrations and backups on direct connections.
- [x] Compare direct reuse with Router pooling under concurrent requests. Record connection creation rate, active and idle sessions, median and p95 latency, errors and recovery after a database restart.
- [x] Test transaction isolation, insert IDs, session state, connection loss and recovery. Verify no open database connections are inherited from the preloaded Gunicorn parent.
- [x] Document the chosen production route, pool limits and fallback. Direct TLS stays enabled by default. Enable Router pooling when production measurements justify it.

**Complete when** all catalog queries use Django-managed connections, reuse is measured, and the pooled and direct paths produce equivalent results. A persistent connection per worker and a shared pool are different mechanisms.

<a id="phase-6"></a>
## Phase 6 — Repositories and transactions

- [ ] Move SQL execution into catalog repositories one domain at a time. Start with vehicles, brake pads, discs and adapters. Keep HTTP handling in views, validation in DRF serializers and business decisions in services.
- [ ] Centralize row mapping, safe parameter binding, allowed SQL identifiers, error handling and structured logging. Preserve existing response shapes with contract tests.
- [ ] Remove per-statement commits and swallowed database exceptions. Wrap a complete catalog edit in `transaction.atomic(using="catalog")` and propagate failures.
- [x] Verify rollback for [vehicle relationship updates](../Backend/GoldFrenAPI/Services/Vozidla_Service.py) and adapter edits. Verify that a failed assignment save preserves previous assignments and audit fields and that a successful save invalidates the assignment cache after commit.
- [ ] Verify commit-time invalidation and visibility and filter scope for all affected category, vehicle, product and search caches.
- [x] Document the media replacement and product edit recovery procedure.
- [ ] Define recovery for other writes spanning the core and catalog databases or files.

Vehicle assignment requests lock the vehicle row and apply all inserts and deletes on the catalog alias. Assignment cache invalidation runs after commit. Media replacement uses an atomic rename after validation. The upload and product edit remain separate requests. If the edit fails, retry with the uploaded filename or restore the replaced file from the media backup. Files with a previous extension stay available to existing records.

**Complete when** a failed multi-step save leaves the original data intact, a successful save is immediately visible, and all existing API contract tests pass.

<a id="phase-7"></a>
## Phase 7 — Authentication and authorization

Use the proposed role matrix to review permissions before assigning them. Keep `Internal` and `External` compatible with current clients during the transition.

| Role | Intended access |
| --- | --- |
| Superuser | Full system administration |
| Administrator | Manage catalog, publication and permitted account operations |
| Editor | Edit catalog data. Grant publishing separately if approved |
| Viewer | Read-only administration |
| External | Explicitly authorized API operations |
| Anonymous | Published catalog only |

- [x] Enforce server-side authorization for `states`. Verify direct API coverage for unpublished listings, searches and relationships, the vehicle cache's audit fields and visibility, and v2 CSV export scopes.
- [x] Set class-level permissions on [ImageUploadView](../Backend/GoldFrenAPI/Views/Image_View.py). Validate paths, component IDs, content, size and SVG handling before replacing existing files.
- [x] Require explicit account-management permissions. Limit staff assignments and apply password validation to account creation and password changes.
- [x] Align frontend expiry and logout behavior with the actual access token. Verify expired, disabled, external and unauthenticated sessions.
- [ ] Approve the production role policy and grants. Confirm whether active Internal accounts should keep catalog editing and publication access or require separate Administrator, Editor and Viewer permissions.
- [ ] Complete positive and negative API tests for the approved roles across lists, search, details, counts, exports, cached responses and writes. Verify permissions independently of frontend guards.
- [ ] Finish standardizing safe error responses, logging and rate limits. Verify production logs and responses omit credentials and raw database errors.

The current catalog policy grants active Internal users and superusers access to unpublished records and audit fields. Anonymous and External callers receive published records. The legacy vehicle and manufacturer publication flags continue to treat `NULL` as published. Media uploads accept JPEG and PNG up to 24 megapixels and static SVG drawings for vectors, subject to the upload size limit. Existing media URLs remain public.

Active Internal accounts need explicit Django permissions for dashboard account operations. A superuser can grant `Accounts.view_catalog_accounts` for account lists, details and exports, `Accounts.add_catalog_accounts` for registration, and `Accounts.change_catalog_accounts` for profile and activation edits. The permissions appear under **Catalog account** in Django admin. The migration adds the permissions without assigning them to users or groups. Staff assignment and Django's user and group administration require a superuser. Delegated managers can edit ordinary accounts and create accounts in groups without Django permissions.

Login uses the expiration of the issued access token. Accounts in both groups use Internal access, and active superusers have Internal access without a group assignment. External-only accounts retain the Basic login endpoint and receive a bearer token without dashboard account data. Rollout requires signing in again to issue tokens that can be invalidated after a password change. [Simple JWT settings](https://django-rest-framework-simplejwt.readthedocs.io/en/stable/settings.html#check-revoke-token)

**Complete when** unauthorized reads and writes are rejected and each permitted workflow works with the intended role. Resolve critical findings before the first production cutover.

<a id="phase-8"></a>
## Phase 8 — Server-side pagination and SQL performance

- [x] Define a versioned API contract supporting `page`, `page_size`, `ordering`, `search` and domain filters. Return `data`, `count`, `page`, `page_size`, `total_pages`, `next` and `previous`. Document page numbering and navigation types.
- [x] Start with page 1, default size 25 and maximum 100. Validate page bounds and permitted sort fields. Return HTTP 200 with an empty collection for valid searches with no matches.
- [x] Apply visibility, filtering, grouping and sorting before pagination. Use the same logical records for counts and pages, with a unique tie-breaker for every sort order. Preserve filters in navigation.
- [x] Fix brake-disc totals by counting the same visible base and variant rows returned by [the updated view](../Backend/Catalog/migrations/sql/0008_disc_variant_publication.sql). Give each variant a stable row identity in the versioned API.
- [x] Fix grouped brake-pad searches so multiple positions cannot inflate product counts. Cover empty, first, last and out-of-range pages, ties and changes in filters.
- [x] Ship paginated v2 listings and fetch full product records on demand in the editor. Verify representative listing payloads and full record fields.
- [ ] Confirm the remaining legacy API consumers. Retire unrestricted `limit=0` after the last consumer moves.
- [x] Provide authorized exports for the current page, selected IDs across pages and all matching results. Apply the same filters and permissions as the grid.
- [ ] Measure expensive joins, `GROUP_CONCAT`, `FIND_IN_SET`, counts and sorts using `EXPLAIN ANALYZE`. Add justified indexes through migrations. Compare the MySQL 9.7 optimizers on representative queries before changing defaults.

### Endpoint rollout

- [x] Brake-disc listing and variants at `GET /api/goldfren/v2/kotouce/`
- [x] Vehicles by category and search
- [x] Brake pads and filtered searches
- [x] Brake-disc filtered searches
- [x] Manufacturers
- [x] Vehicle-to-product relationships
- [x] Remaining product categories
- [x] User lists

**Complete when** paging through a fixed dataset returns every matching row exactly once, totals match the displayed entities, and ordinary list requests return only the requested page.

<a id="brake-disc-pagination"></a>
### Versioned API pagination

List endpoints under `/api/goldfren/v2/` return `data`, `count`, `page`, `page_size`, `total_pages`, `next` and `previous`. Navigation links are absolute URLs or `null`. They preserve the search, filters and ordering.

| Parameter | Behavior |
| --- | --- |
| `page` | One-based page number. Defaults to 1. |
| `page_size` | Defaults to 25 and accepts 1 through 100. |
| `ordering` | Prefix an allowed sort field with `-` for descending order. Record IDs break ties. |
| `search` | Match a literal substring, up to 255 characters. Search uses the part number, vehicle or manufacturer name, or account details, depending on the list. |
| `states` | Include both publication states when set to `true` by an active Internal user or superuser. Account lists use `is_active`. |
| `grid_filters` | Product listings, product searches and product compatibility accept JSON pairs such as `[["material","organic"],["material","sintered"],["all","123"]]`. Terms in the same column are alternatives. Each column group must match. `all` searches the fields displayed by the grid. |

A valid search with zero results returns page 1 with an empty `data` array and `total_pages: 0`. Invalid filters, sorts or page bounds return HTTP 400. Each result includes a stable `row_id` for selection and exports.

| List path under `/api/goldfren/v2/` | Domain filters and ordering |
| --- | --- |
| `adaptery/`, `brzdice/`, `desticky/`, `hadicky/`, `kotouce/`, `prislusenstvi/`, `pumpy/` | Filter by `kategorie` or a fitment `pozice` label. Additional filters include `typ`, `typ_uchyceni`, pad `material`, `oem_cisla`, `konkurence` and measurement bounds specific to the product. Default sort is `cislo_dilu`. Discs also support `od` and `thk`, other products support `kod` and their measurement fields. |
| `<product>/filter/` | Use the same filters and sort by grid fields, including the displayed `pozice` labels. Search results require a matching vehicle fitment, except for accessories, whose search covers all visible accessories. Disc bounds are `vnejsi_prumer_min/max`, `roztecny_prumer_min/max`, `vnitrni_prumer_min/max` and `tloustka_min/max`. |
| `vozidla/`, `vozidla/kategorie/`, `vozidla/filter/` | Filter by `kategorie`, `vyrobce`, `subkategorie`, `objem`, `model` or `rok_vyroby`. Sort by `vyrobce` (default), `model`, `objem`, `rok_od` or `kod`. The `kategorie_kod` alias accepts a category slug or ID. |
| `vozidla/vyrobce/` | Filter by `kategorie`, sort by `nazev` (default) or `kod`. |
| `vozidla/<id>/sortiment/<product>/`, `<product>/<id>/vozidla/`, `sortiment/?vyrobce_kod=<id>` | Return one row for each vehicle, product and position assignment. Filter by `vyrobce` or position ID `pozice`. Sort by `cislo_dilu` (default), `vyrobce`, `model`, `pozice` or `vozidlo`. Assignment management routes include internal-only available positions. |
| `<product>/<id>/compatibility/` | Return one row per vehicle. Filter and sort by displayed compatibility fields such as `kategorie_nazev`, `oznaceni_vozidla`, `rok_do` and the grouped position labels in `pozice_nazev`. |
| `users/` | Filter by `group` or `is_active`. Sort by `username` (default), `last_name`, `email`, `date_joined` or `last_login`. |

Use `kotouce/<kod>/` for base disc details and `kotouce/variants/<varianta_kod>/` for a specific variant. The v2 API also exposes the existing product, vehicle and manufacturer writes, account operations, login, media uploads and metrics reports. The frontend grids use v2, and legacy list routes remain available while existing consumers transition.

### CSV exports

Append `export/` to a versioned list path before its query string. Exports require an active Internal account or superuser, and account exports additionally require `Accounts.view_catalog_accounts`. The CSV contains the same fields, filters, ordering and visibility scope as the list.

| Request | Rows exported |
| --- | --- |
| `GET /api/goldfren/v2/kotouce/export/?scope=page&page=2` | The requested page. `page` is the default export scope. |
| `POST /api/goldfren/v2/kotouce/export/?scope=selected` with `{"row_ids":["disc:42","variant:19"]}` | Up to 1,000 selected IDs across pages that still match the active filters and publication scope. |
| `GET /api/goldfren/v2/kotouce/export/?scope=all&search=219` | Every authorized row matching the filters. |

<a id="v21-verification"></a>
### V2.1 development verification

- The 23 automated checks passed. The MySQL contracts covered a foreign-key failure after an earlier delete, the original assignment audit values, commit callbacks, JWT roles and account status, publication, pagination ties and grouped pad totals.
- MySQL 9.7.4 applied, reversed and reapplied the disc-variant view migration. A complete walk of the fixed repository dataset returned 1,239 unique disc rows across 13 pages at size 100. The legacy public total matched.
- The grouped brake-pad search returned the same 685 product rows and position strings as the previous page query. The previous count reported 1,166 position rows. On this dataset, MySQL `EXPLAIN ANALYZE` measured approximately 164 ms for the previous count and 2.9 ms for the new count. The first 25 rows took approximately 137 ms with the previous page query and 8.2 ms with the new one. The versioned disc count and first page took approximately 1 ms in one query.
- Run `python manage.py test Catalog` for baseline and API tests. For the full suite, use the [current branch verification command](#current-branch-verification) on an isolated MySQL server where Django can create and drop `test_goldfren_core` and `test_goldfren_data`.
- The v2 motorcycle list returned 25 rows in about 8 KB of JSON with a total of 10,838 matches. The equivalent legacy full-list response was 3.26 MB. MySQL `EXPLAIN ANALYZE` measured about 12 ms for the v2 count and first page together on the repository dataset.
- Subsequent contracts added coverage for account permission grants, Django admin restrictions, password policy and token invalidation, product writes and publication auditing, adapter rollback, and all three CSV scopes. The 35-test run, production frontend build and requests through development Nginx passed in that round. The [current branch run](#current-branch-verification) passed 47 tests.

<a id="phase-9"></a>
## Phase 9 — Separate administration

- [x] Reserve `/admin/*` for React and move Django admin to `/django-admin/` in [development Nginx](../Docker/nginx/default.dev.conf), [production Nginx](../Docker/nginx/default.prod.conf) and [Django URLs](../Backend/goldfren/urls.py). Keep public and legacy API routes available.
- [x] Separate the public and admin route trees, layouts and translation namespaces within one application build. Reuse shared components.
- [x] Restore and verify the session with loading and error states in [the route guard](../Frontend/src/utils/ProtectedRoutes.jsx). Apply page-level permission checks before loading protected admin pages.
- [x] Lazy-load the [admin entry point](../Frontend/src/App.jsx), admin translations and individual dashboard pages. Preserve lazy Excel loading. The production build emitted separate admin, chart and Excel chunks.
- [ ] Verify login redirects, refreshes, deep links, expired sessions, unauthorized access and logout. Confirm a direct visit to an admin URL while logged out does not fetch dashboard code or data.
- [ ] Compare the production bundle and browser network trace against Phase 0. Check the home page, public search, product detail and login. Verify when charts and edit dialog code load.

The React dashboard uses `/admin/*`, and Django administration uses `/django-admin/`. The frontend checks `GET /api/goldfren/v2/auth/session/` before loading the dashboard. Login returns to the requested admin route after session verification.

**Complete when** anonymous visits load zero admin-specific JavaScript bundles or admin API data, and authorized users can refresh a dashboard deep link successfully.

<a id="phase-10"></a>
## Phase 10 — TanStack Query

- [x] Introduce the [shared API client](../Frontend/src/services/apiClient.js) with bearer authentication, cancellation, error mapping and request options.
- [x] Preserve pagination metadata in the public and admin query hooks. Key requests by page, size, sort, filters, language and access scope.
- [x] Use URL parameters for public search and pagination. Debounce grid filter changes by 150 ms, pass cancellation signals to fetch, and reset the page after filter changes.
- [x] Deduplicate requests with TanStack Query. Keep the previous page visible while the same grid updates and configure stale times and read retries.
- [x] Clear private cached data on logout and session changes.
- [ ] Finish and verify invalidation of affected lists, details and statistics after edits, including public compatibility results after vehicle assignment changes.
- [ ] Test rapid filtering, back and forward navigation, session expiry, empty results, failed requests and recovery.

Public product lists, detail and variants, vehicle compatibility, both home search modes, and the migrated administration grids use TanStack Query. Product listings, product search results and compatibility grids request a single v2 page for each filter, sort or page change. Public CSV, Excel and printing continue to use selected rows across pages.

**Complete when** page changes fetch only the required data, stale responses cannot replace newer results and private data cannot carry over between users.

<a id="phase-11"></a>
## Phase 11 — TanStack Table and shadcn/ui

- [x] Inventory the two legacy grids and preserve their catalog filters, detail links, selection and editing actions in the [shared grid](../Frontend/src/components/DataGrid/shared/CatalogGrid.jsx).
- [x] Pilot the public catalog grid with TanStack Table for state, TanStack Query for data, and shadcn/ui and Tailwind for the controls. Apply it to public category pages, search results and compatibility lists.
- [x] Build the shared table, toolbar, filters, pagination, column visibility, selection, export, loading, empty and error components. Keep admin actions permission-aware.
- [x] Enable manual server-side pagination and supported sorts and filters. Supply the filtered row count and translate the zero-based UI index to the one-based API page.
- [x] Offer page sizes 10, 25, 50 and 100. Use stable row IDs, including disc variants. Keep selection across pages and clear it when filters change.
- [x] Preserve selected-row CSV, Excel and printing. Provide a server-generated CSV of all filtered vehicles and verify the API's page, selected and all-matching CSV scopes.
- [x] Preserve existing add, edit and publish actions. Verify representative vehicle and product writes, publication auditing and rollback in the backend contracts.
- [x] Apply public product, product search and compatibility grid filters and sorts before paging in the v2 API.
- [ ] Verify all page sizes, selection, export counts and labels across pages in the browser. Confirm users can distinguish current-page, selected-row and all-filtered exports where offered.
- [ ] Exercise add, edit and publish from the browser. Evaluate React Hook Form and Zod for forms. Add bulk actions or virtualization only where needed.
- [x] Migrate the vehicle administration grid. Keep the existing add, edit, publish, and product assignment dialogs and use authenticated v2 pages for filters and sorting.
- [x] Roll out TanStack Table and GoldFren-styled shadcn/ui across administration, including catalog products, manufacturers, accounts, manufacturer fitments and analytics reports.
- [x] Retire the two legacy React grids.
- [x] Migrate the remaining editable lists and manufacturer fitment report to authenticated v2 pages with TanStack Query.

The public pilot remembers visible columns by table type and keeps product links available. Selection persists across pages and clears when filters change. Exports use the selected rows and their configured fields even when a column is hidden on screen. Catalog paging and supported sorts still use the v2 API.

The vehicle pilot supports selected-row CSV, Excel and printing, plus a server-generated CSV of all filtered vehicles. The edit form retrieves the raw vehicle record before saving, including an unset end year and the vehicle note. Private query data is cleared when the session ends or changes.

Product, manufacturer and account grids use server-side paging, sorting and grouped filters. Product editors fetch the full base record when opened. Manufacturer fitment reports page each published category and load all matching rows only when exporting the multi-sheet workbook. Website analytics retain their date ranges and sortable report tables, with a matching traffic chart on the dashboard.

**Complete when** public and admin grids share one implementation, exports are correct across pages and the browser no longer downloads whole datasets for normal pagination.

<a id="phase-12"></a>
## Phase 12 — CI, production cutover and recovery

### Automated checks and backup operations

- [x] Run the existing Django test suite on disposable MySQL 9.7. Verify fixture-based product writes, vehicle relationships, variant counts, filtering, uploads, permissions and exports.
- [x] Rehearse a populated catalog upgrade and repeated deployment with the repository dataset. See [current branch verification](#current-branch-verification).
- [x] Generate, checksum and restore a matching database and media backup in isolation. See the [foundation runbook](database-foundation.md#local-verification-record).
- [ ] Run pytest and pytest-django against a disposable MySQL 9.7 instance in CI. Include the existing contracts and cover empty installation, previous-version upgrade, repeated deployment, imports, permissions, rollback and pooling.
- [ ] Run Vitest and React Testing Library for components, and Playwright for public search, login, admin refresh, editing, exports and logout.
- [ ] Add GitHub Actions checks for backend and frontend linting, tests, production builds and migration validation. Keep production credentials outside CI test jobs.
- [ ] Automate backups for both databases and media. Configure retention, failure alerts and scheduled restore rehearsals.

### Release checklist

Use a fresh copy of this checklist for each milestone. The clean database cutover steps apply to V2.0 and any later rebuild. Use the [database foundation runbook](database-foundation.md#baseline-and-production-installation) for import and restore commands.

#### Before the production rehearsal

- [ ] Select the release revision and record its image versions. Prepare an isolated production Compose project with fresh volumes, separate secrets and available ports. Check TLS and confirm which external integrations the rehearsal will exercise.
- [ ] Complete the live deployment and account inventories. Record current schema, catalog and account baselines, and agree on smoke and performance targets. See [Phase 0](#phase-0) and [Phase 4](#phase-4).
- [ ] Approve the role policy and intended grants for retained accounts. Confirm the plan to rotate or retire the exposed legacy database credential and update affected integrations. Verify which account will perform production administration. See [Phase 7](#phase-7).
- [ ] Obtain a fresh, approved, consistent rehearsal snapshot of both live databases and matching uploads. Verify checksums and off-host retention. Identify the rehearsal operator, recovery targets and rollback triggers.

#### Production rehearsal required before cutover

- [ ] Restore and import the rehearsal snapshot into the isolated project using the selected release images. Reconcile schema, counts, IDs, variants, ownership, permissions and uploaded media. Run the media audit and apply the approved `219-003F` repair only if the snapshot still references the missing vector.
- [ ] Test representative login and account permissions, catalog search and detail pages, editing and publication, vehicle assignments, uploads and exports through production Nginx. Include the [direct API permission checks](#phase-7), [admin browser checks](#phase-9) and [cross-page export checks](#phase-11). Compare timings and browser transfers with the baseline.
- [ ] Verify backup creation and restoration and rehearse rollback. Record restore duration, expected downtime, results and any corrections. Repeat affected checks if the release revision or deployment configuration changes.
- [ ] Approve the maintenance window, responsible operator, rollback authority and go/no-go criteria. Confirm production secrets, TLS, account grants, session reset and integrations. Verify legacy credential rotation or retirement and the backup destination, retention and failure alerts.

#### Live cutover

- [ ] Prepare the new environment alongside the existing deployment. Keep the existing deployment as the sole writer until the maintenance window. Pause writes, imports, uploads and background jobs, then capture and checksum a fresh paired snapshot of both databases and media.
- [ ] Restore the final backup in isolation and import or reconcile the final snapshot into the new environment exactly once. Repeat the catalog, account and media reconciliation. Apply the `219-003F` repair only if the final snapshot still has the same missing reference.
- [ ] Verify representative retained users and the production Internal superuser can sign in with their own credentials. Check intended permissions, historical ownership and representative reads and edits. Switch traffic after validation and run production smoke checks before reopening writes.
- [ ] Monitor API errors, p95 latency, database connections, slow queries, disk usage and backup status. Route traffic back to the original stack if checks fail before writes resume. After writes resume, pause them and reconcile new changes before any rollback.
- [ ] Retain the old environment and backups through the agreed recovery period. Verify a restore from the new deployment and record the release outcome.

**Complete when** the release meets the agreed baseline, data checks pass, backups are running and recovery has been rehearsed.

<a id="phase-13"></a>
## Phase 13 — Further modernization

Prioritize these items after the core migration using production measurements and user feedback.

- [ ] Gradually introduce TypeScript, starting with shared API contracts and grid components.
- [ ] Publish OpenAPI documentation and evaluate generated client types.
- [ ] Evaluate Redis when shared caching or invalidation across instances becomes necessary.
- [ ] Move long-running imports and exports to background jobs when measured execution times justify it.
- [ ] Add administrator audit history, database monitoring and centralized application error reporting.
- [ ] Review image optimization, accessibility, localization consistency and public catalog SEO.

**Complete when** each follow-up has been delivered or moved to a separately tracked issue with a rationale.

## Workflow for future SQL changes

1. Add a new numbered Django migration and its versioned SQL file. Keep applied migrations and their SQL unchanged.
2. Specify the database alias, dependencies, expected data changes and recovery steps. Separate expensive backfills from schema changes when appropriate.
3. Test on an empty database and an upgraded copy. Verify a second run performs no additional work.
4. Commit the migration, SQL and tests together. Review the migration plan and backup status before deployment.
5. Run the one-shot migration service, verify the recorded versions and actual schema, then start the application and check the affected feature.

## Reference documentation

- [Django migration operations](https://docs.djangoproject.com/en/6.1/ref/migration-operations/), [multiple databases](https://docs.djangoproject.com/en/6.1/topics/db/multi-db/) and [raw SQL](https://docs.djangoproject.com/en/6.1/topics/db/sql/)
- [Django persistent connections](https://docs.djangoproject.com/en/6.1/ref/databases/#persistent-connections) and [MySQL Router connection sharing](https://dev.mysql.com/doc/mysql-router/26.10/en/mysql-router-general-features-connection-sharing.html)
- [MySQL 9.7 release notes](https://dev.mysql.com/doc/relnotes/mysql/9.7/en/) and [Docker Compose startup order](https://docs.docker.com/compose/how-tos/startup-order/)
- [React lazy loading](https://react.dev/reference/react/lazy), [TanStack Table pagination](https://tanstack.com/table/latest/docs/framework/react/guide/pagination) and [shadcn/ui data tables](https://ui.shadcn.com/docs/components/data-table)
