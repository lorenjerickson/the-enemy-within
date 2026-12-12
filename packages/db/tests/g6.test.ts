/** The G6 media store contract against PostgreSQL, on a fresh database; services runs the same in memory. Then what only
 * the database can show: another world's uploads are invisible to row-level security, and a player reads them. */
import { mediaStoreContract, type MakeMedia } from "@wanderlust/services/contracts/g6";
import { test } from "node:test";
import assert from "node:assert/strict";
import { beginUpload } from "@wanderlust/services";
import { postgresRepositories } from "../src/repositories.ts";
import { withContext } from "../src/tx.ts";
import { freshDatabase } from "./fresh.ts";

const make: MakeMedia = async () => {
  const db = await freshDatabase();
  return { ...postgresRepositories(db.pool), close: () => db.drop() };
};
mediaStoreContract(make);

test("another world's uploads are invisible; a player reads which are ready but can't change them", async () => {
  const db = await freshDatabase();
  try {
    const r = postgresRepositories(db.pool);
    const gm = (await r.accounts.create("gm-media@example.test", ["gm"])).id;
    const world = await r.scopes.createWorld(gm, "Pictured");
    const other = await r.scopes.createWorld(gm, "Elsewhere");
    const m = await beginUpload(r.authoring, r.media, world, { name: "Ada", kind: "image", use: "portrait", contentType: "image/png", bytes: 4 });
    await withContext(db.pool, { worldId: other.worldId, userId: gm, as: "gm" }, async (_, c) => {
      assert.equal((await c.query("SELECT * FROM media_upload")).rowCount, 0);
    });
    await withContext(db.pool, { worldId: world.worldId, userId: gm, as: "player" }, async (_, c) => {
      assert.deepEqual((await c.query("SELECT artifact_id, ready FROM media_upload")).rows, [{ artifact_id: m.id, ready: false }]);
      await assert.rejects(c.query("UPDATE media_upload SET ready = true"), /permission denied/);
    });
  } finally {
    await db.drop();
  }
});
