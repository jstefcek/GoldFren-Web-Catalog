#!/bin/sh
set -eu

lineage=/etc/letsencrypt/live/catalog.goldfren.cz
active=/etc/nginx/conf.d/default.conf
tls=/etc/nginx/catalog-tls.conf

# Certbot atomically replaces lineage symlinks after issuing or renewing.
certificate_version() {
    stat -L -c '%i:%s:%Y' "$lineage/fullchain.pem" "$lineage/privkey.pem" 2>/dev/null
}

if loaded=$(certificate_version); then
    cp "$tls" "$active"
else
    loaded=''
    cp /etc/nginx/catalog-acme.conf "$active"
fi

(
    while sleep 10; do
        current=$(certificate_version) || continue
        [ "$current" != "$loaded" ] || continue
        cp "$tls" "$active"
        if nginx -t && nginx -s reload; then
            loaded=$current
        fi
    done
) &
