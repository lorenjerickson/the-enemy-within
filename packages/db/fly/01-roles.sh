#!/bin/bash
# The database's roles (G0d D23) for staging on Fly (G7), as packages/db/docker/01-roles.sql makes them locally, but
# with the passwords from the app's secrets (OWNER_PASSWORD, APP_PASSWORD) instead of fixed development ones.
# Runs once, when the volume is first initialised (the postgres image's /docker-entrypoint-initdb.d).
set -euo pipefail
: "${OWNER_PASSWORD:?set it with fly secrets set}" "${APP_PASSWORD:?set it with fly secrets set}"
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v owner_pw="$OWNER_PASSWORD" -v app_pw="$APP_PASSWORD" <<'SQL'
CREATE ROLE wanderlust_owner LOGIN PASSWORD :'owner_pw' CREATEDB;
CREATE ROLE wanderlust_app LOGIN PASSWORD :'app_pw' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
CREATE ROLE wanderlust_player NOLOGIN NOSUPERUSER NOBYPASSRLS;
GRANT wanderlust_player TO wanderlust_app;
ALTER DATABASE wanderlust OWNER TO wanderlust_owner;
SQL
