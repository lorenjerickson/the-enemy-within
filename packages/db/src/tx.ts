/**
 * Every transaction runs in a context the service proved (G0d D23; G0c EV47): it begins with SET LOCAL app.world_id,
 * app.user_id and app.as, so row-level security sees only that world; a player's or spectator's transaction also
 * switches to wanderlust_player, which reads only the views without GM-only parts (D24). LOCAL: the settings end with
 * the transaction, so a pooled connection never carries one request's world into the next.
 */
import pg from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import type { UserId, WorldId } from "@wanderlust/domain";
import type { Acting, Scope } from "@wanderlust/services";
import * as schema from "./schema.ts";

export type Db = NodePgDatabase<typeof schema>;
export type Context = { worldId?: WorldId; userId?: UserId; as?: Acting };

/** The local development database as the application (docker-compose.yml); a deployment sets DATABASE_URL. */
export const appUrl = () => process.env.DATABASE_URL ?? "postgres://wanderlust_app:app@localhost:5433/wanderlust";

export const makePool = (url: string = appUrl()) => new pg.Pool({ connectionString: url, max: 10 });

/** Runs fn in one transaction with the context set; commits if it returns, rolls back if it throws. */
export async function withContext<T>(pool: pg.Pool, ctx: Context, fn: (db: Db, client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "SELECT set_config('app.world_id', $1, true), set_config('app.user_id', $2, true), set_config('app.as', $3, true)",
      [ctx.worldId ?? "", ctx.userId ?? "", ctx.as ?? ""],
    );
    if (ctx.as === "player" || ctx.as === "spectator") await client.query("SET LOCAL ROLE wanderlust_player");
    const result = await fn(drizzle(client, { schema }), client);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Runs fn in a proved scope's world, as its user and role. */
export const inScope = <T>(pool: pg.Pool, scope: Scope, fn: (db: Db, client: pg.PoolClient) => Promise<T>) =>
  withContext(pool, { worldId: scope.worldId, userId: scope.userId, as: scope.as }, fn);
