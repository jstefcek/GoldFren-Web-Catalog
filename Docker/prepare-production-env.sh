#!/bin/sh
set -eu

if [ "$#" -ne 1 ] || [ -z "$1" ]; then
    echo "Usage: sh Docker/prepare-production-env.sh certificate-contact@example.com" >&2
    exit 2
fi
# Keep the address a literal value in the generated Compose environment file.
case "$1" in
    *[!A-Za-z0-9._+@-]*|*@*@*) echo "Invalid certificate contact email" >&2; exit 2 ;;
    ?*@?*.?*) ;;
    *) echo "Invalid certificate contact email" >&2; exit 2 ;;
esac
cd "$(dirname "$0")/.."
mkdir -p nginx/certbot/conf nginx/certbot/www Backend/GoldFren_Media logs backups
umask 077
temporary=$(mktemp .env.production.XXXXXXXX)
trap 'rm -f -- "$temporary"' EXIT
{
    printf 'COMPOSE_FILE=docker-compose.prod.yaml\nGOLDFREN_ACME_EMAIL=%s\n' "$1"
    for name in MYSQL_ROOT_PASSWORD MYSQL_MIGRATION_PASSWORD MYSQL_DATA_PASSWORD DJANGO_SECRET_KEY; do
        value=$(openssl rand -hex 32)
        printf 'GOLDFREN_%s=%s\n' "$name" "$value"
    done
} > "$temporary"
# Hard-link the completed file so an existing deployment keeps its secrets.
if ! ln "$temporary" .env; then
    echo 'Could not create .env. Keep and edit your existing deployment settings.' >&2
    exit 1
fi
echo 'Created .env. Run docker compose up -d --build --wait.'
