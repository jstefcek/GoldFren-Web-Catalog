#!/bin/sh
set -eu

# Nginx serves all catalog domains using this Certbot lineage.
[ "${RENEWED_LINEAGE:-}" = /etc/letsencrypt/live/catalog.goldfren.cz ] || exit 0

# Each renewal gets its own marker so a concurrent reload cannot discard it.
mktemp /var/lib/goldfren-certbot/renewed.XXXXXXXX >/dev/null
