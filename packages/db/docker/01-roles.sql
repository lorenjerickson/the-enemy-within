-- The database's roles (G0d D23), made once when the container's data volume is first created.
-- wanderlust_owner: owns the schema and runs migrations; can create the test databases.
-- wanderlust_app:   what the API connects as; owns nothing and can't bypass row-level security.
-- wanderlust_player: what the API switches to (SET LOCAL ROLE) for a player's or spectator's request: it reads the
--                    player-facing views only, never the tables with GM-only parts (D24).
CREATE ROLE wanderlust_owner LOGIN PASSWORD 'owner' CREATEDB;
CREATE ROLE wanderlust_app LOGIN PASSWORD 'app' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
CREATE ROLE wanderlust_player NOLOGIN NOSUPERUSER NOBYPASSRLS;
GRANT wanderlust_player TO wanderlust_app;
ALTER DATABASE wanderlust OWNER TO wanderlust_owner;
