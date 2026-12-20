/** The G4 run store contract against PostgreSQL, on a fresh database; services runs the same in memory. Then what only
 * the database can show: the record is append-only for the application, and RLS keeps each world's to itself. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { runStoreContract, type MakeRuns } from "@wanderlust/services/contracts/g4";
import { command, createRun } from "@wanderlust/services";
import { postgresRepositories } from "../src/repositories.ts";
import { withContext } from "../src/tx.ts";
import { freshDatabase } from "./fresh.ts";

const make: MakeRuns = async () => {
  const db = await freshDatabase();
  return { ...postgresRepositories(db.pool), close: () => db.drop() };
};
runStoreContract(make);

test("the record is append-only for the application, and each world sees only its own", async () => {
  const db = await freshDatabase();
  try {
    const r = postgresRepositories(db.pool);
    const gm = (await r.accounts.create("gm-append@example.test", ["gm"])).id;
    const world = await r.scopes.createWorld(gm, "Appendable");
    const { scope: run } = await createRun(r.runs, await r.scopes.createCampaign(world, "C"), "R");
    await command(r.runs, run, "k-append-0", { type: "open-session" });
    await command(r.runs, run, "k-append-1", { type: "begin-session" });
    const other = await r.scopes.createWorld(gm, "Elsewhere");
    await withContext(db.pool, { worldId: world.worldId, userId: gm, as: "gm" }, async (_, c) => {
      for (const sql of ["UPDATE event SET payload = '{}'", "DELETE FROM event", "DELETE FROM snapshot", "UPDATE stream SET kind = 'character'"]) {
        await c.query("SAVEPOINT s");
        await assert.rejects(c.query(sql), /permission denied/, sql);
        await c.query("ROLLBACK TO SAVEPOINT s");
      }
      assert.equal((await c.query("SELECT count(*)::int AS n FROM event")).rows[0].n, 3);
    });
    await withContext(db.pool, { worldId: other.worldId, userId: gm, as: "gm" }, async (_, c) => {
      for (const t of ["stream", "event", "run_state", "snapshot"]) assert.equal((await c.query(`SELECT count(*)::int AS n FROM ${t}`)).rows[0].n, 0, t);
    });
  } finally {
    await db.drop();
  }
});
