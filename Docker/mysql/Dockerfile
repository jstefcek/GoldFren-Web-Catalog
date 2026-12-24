FROM mysql:9.7.4.1@sha256:5f4a2cb7e07ec00c119d129fea05b4f6013017ff1967eec9754c33dbb076be96
COPY --chmod=0644 Docker/mysql/my.cnf /etc/mysql/conf.d/goldfren.cnf
COPY --chmod=0644 Docker/mysql/01-goldfren.sh /docker-entrypoint-initdb.d/01-goldfren.sh

# Check the same authenticated, private TCP route used by the app.
HEALTHCHECK --interval=5s --timeout=5s --start-period=30s --retries=20 \
    CMD MYSQL_PWD="$(cat /run/secrets/mysql_data 2>/dev/null || printf '%s' "$GOLDFREN_MYSQL_DATA_PASSWORD")" \
        mysql --protocol=TCP --host=127.0.0.1 --user=goldfren_data --ssl-mode=REQUIRED \
            --connect-timeout=3 --batch --skip-column-names --execute="SELECT 1"
