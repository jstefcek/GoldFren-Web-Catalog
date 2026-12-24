#!/bin/bash
set -euo pipefail
umask 077

# Pause application writes and uploads for the matching database/media snapshot.
if [[ ! -d /backup || ! -w /backup ]]; then
    echo 'Bind mount a protected, writable directory at /backup.' >&2
    exit 1
fi

work=$(mktemp -d /backup/.snapshot.XXXXXXXX)
trap 'rm -rf -- "$work"' EXIT
if [[ -r /run/secrets/mysql_data ]]; then
    data_password="$(cat /run/secrets/mysql_data)"
else
    data_password="${GOLDFREN_MYSQL_DATA_PASSWORD:?Backup password is required}"
fi
MYSQL_PWD="$data_password" mysqldump \
    --host=goldfren_mysql --protocol=TCP --ssl-mode=REQUIRED --user=goldfren_data \
    --single-transaction --quick --skip-lock-tables --skip-triggers --skip-masking-policies --no-tablespaces --set-gtid-purged=OFF \
    --databases goldfren_core goldfren_data | gzip > "$work/databases.sql.gz"
tar -C /media -czf "$work/media.tar.gz" .
(cd "$work"; sha256sum databases.sql.gz media.tar.gz > SHA256SUMS)
suffix=${work##*.}
destination="/backup/goldfren-$(date -u +%Y%m%dT%H%M%SZ)-$suffix"
mv -- "$work" "$destination"
echo "$destination"
