# Staging's PostgreSQL on Fly (G7; Loren 2026-12-11: our own PostgreSQL for staging, Managed Postgres tried before
# production). The same image as locally (docker-compose.yml), with the roles made from secret passwords on first start.
FROM postgres:18
COPY --chmod=755 01-roles.sh /docker-entrypoint-initdb.d/01-roles.sh
