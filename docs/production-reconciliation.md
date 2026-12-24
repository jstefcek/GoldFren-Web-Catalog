# October 10 production snapshot reconciliation

The supplied logical backup was taken on October 10, 2026 at 16:07:18 from MySQL 8.0.43. It was restored on an isolated MySQL 8.0.43 instance for comparison. An isolated 8.4.11 restore of the same dump let Django 6.1 export the data and natural-key account fixture for the MySQL 9.7.4.1 rehearsal. The live deployment received no changes.

| Area | Rehearsal result |
| --- | --- |
| Catalog | Imported 92,215 rows from all 26 source tables. Row checksums, keys, next IDs and historical owners matched the approved snapshot. |
| Two additional hose tables | Neither `d_hadicka_prislusenstvi` nor `d_hadicka_trubicka` exists in the production dump. The development backup has 2,420 accessory rows and 8,690 tube rows. Migration `0006` preserves their definitions and foreign keys for sources that contain them. The production rehearsal leaves both empty. |
| Schema | Existing primary keys and indexes match. The adapter attachment foreign key has a new name and retains its parent link. Seven relationship editor IDs widen to `INT`. Migration `0007` restores the production default of 1 for `d_vyrobce.publikovat`. The current MySQL release infers a narrower `rok_do` type in `v_vozidlo_desticka` from the unchanged view expression. All 16 view definitions and their full row contents matched before the approved media repair. |
| Accounts | All four users, both groups, four Internal memberships, account flags, password hashes, permissions and ten admin history entries match the source fixture. External is empty. The snapshot contains one active Internal superuser. All catalog editor IDs resolve to retained users. |
| Uploaded media | All 1,467 supplied files were copied and verified by SHA-256 in the V2 rehearsal. One source reference pointed to a missing vector. After the approved repair, all 1,422 catalog references resolve in the verified copy. |

## Cutover steps for the reconciled snapshot

Run `python manage.py clear_missing_219_003f_vector` through the V2 migration service after importing the catalog, if the final snapshot still points to the missing `219-003 plain.svg` for front disc `219-003F` (ID 1207). The command cleared that reference in the rehearsal while retaining the publication flag and original edit metadata. The rear-disc vector stayed assigned to `219-003R`.

Compare a final production database export and matching uploads after writes are paused. Run the [media audit](database-foundation.md#baseline-and-production-installation) and confirm the retained superuser can sign in with their own credentials.

The production Nginx image served the compiled React app, the repaired front-disc API response and the rear-disc SVG in the isolated rehearsal.

The data-only catalog, account fixture, ownership map and detailed audit reports are in the protected, Git-ignored `backups/prod-20261010-v2-reconciliation/` directory. The account fixture contains password hashes. Keep it with the other protected backup material.
