#!/bin/sh
set -eu

# Work on the markers present before the reload. A newer marker is picked up
# by systemd on the next run.
set -- nginx/certbot/reload/renewed.*
[ -f "$1" ] || exit 0

nginx_compose() {
    docker compose --env-file .env.prod -f docker-compose.prod.yaml exec -T nginx "$@"
}

nginx_compose nginx -t
nginx_compose nginx -s reload
rm -- "$@"
printf '%s\n' 'Nginx reloaded after certificate renewal.'
