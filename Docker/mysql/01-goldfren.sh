# Sourced once by the official entrypoint. The temporary server is socket-only.
# Restrict generated secrets to hex so the SQL literals below remain literal.
goldfren_password() {
    local value variable="GOLDFREN_MYSQL_${1^^}_PASSWORD"
    if [[ -r "/run/secrets/mysql_$1" ]]; then
        value="$(cat "/run/secrets/mysql_$1")"
    else
        value="${!variable:-}"
    fi
    if [[ ! "$value" =~ ^[[:xdigit:]]{48,128}$ ]]; then
        mysql_error "mysql_$1 must contain 48–128 hexadecimal characters"
    fi
    printf '%s' "$value"
}

migration_password="$(goldfren_password migration)"
data_password="$(goldfren_password data)"

docker_process_sql <<EOSQL
CREATE DATABASE goldfren_core CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE goldfren_data CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'goldfren_migration'@'%' IDENTIFIED BY '${migration_password}' REQUIRE SSL;
CREATE USER 'goldfren_data'@'%' IDENTIFIED BY '${data_password}' REQUIRE SSL;
GRANT ALL PRIVILEGES ON goldfren_core.* TO 'goldfren_migration'@'%';
GRANT ALL PRIVILEGES ON goldfren_data.* TO 'goldfren_migration'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON goldfren_core.* TO 'goldfren_data'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE, SHOW VIEW ON goldfren_data.* TO 'goldfren_data'@'%';
EOSQL
unset migration_password data_password

# The official entrypoint uses root to finish initialization. Rename it only
# when the temporary server is ready to shut down, with the original grants.
docker_temp_server_stop() {
    docker_process_sql <<'EOSQL'
RENAME USER 'root'@'localhost' TO 'goldfren_root'@'localhost';
EOSQL
    if ! mysqladmin --defaults-extra-file=<( _mysql_passfile ) shutdown -ugoldfren_root --socket="${SOCKET}"; then
        mysql_error "Unable to shut down the temporary server."
    fi
}
