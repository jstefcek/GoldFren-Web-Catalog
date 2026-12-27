#!/bin/sh
set -eu

lineage=/etc/letsencrypt/live/catalog.goldfren.cz
while [ ! -s "$lineage/fullchain.pem" ] || [ ! -s "$lineage/privkey.pem" ]; do
    : "${GOLDFREN_ACME_EMAIL:?Set GOLDFREN_ACME_EMAIL in .env to obtain the first HTTPS certificate}"
    if certbot certonly --non-interactive --agree-tos --email "$GOLDFREN_ACME_EMAIL" \
        --webroot -w /var/www/certbot --cert-name catalog.goldfren.cz \
        -d catalog.goldfren.cz -d catalog.goldfren.com -d katalog.goldfren.cz; then
        break
    fi
    echo 'Certificate issuance failed. Check DNS and inbound port 80. Retrying in one hour.' >&2
    sleep 3600
done

while :; do
    certbot renew --webroot -w /var/www/certbot --quiet || echo 'Certificate renewal failed.' >&2
    sleep 12h
done
