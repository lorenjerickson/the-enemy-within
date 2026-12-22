/**
 * Isolation proofs (G1 tasks 8 and 13; G0d D4, D23, D24): raw SQL under the application's role, bypassing every
 * repository, still sees and writes only the world in its context, and a player's role can't read GM-only parts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { UserId, WorldId } from "@wanderlust/domain";
import { newId } from "@wanderlust/services";
import { withContext } from "../src/tx.ts";
import { freshDatabase } from "./fresh.ts";

const db = await freshDatabase();
test.after(() => db.drop());

const gm = newId<UserId>();
const [wa, wb] = [newId<WorldId>(), newId<WorldId>()];
const [itemA, itemB] = [newId(), newId()];

/** Two worlds, each with a world layer and an item revision carrying a GM-only facet and a GM-only link. */
test.before(async () => {
  await withContext(db.pool, {}, (_, c) => c.query("INSERT INTO app_user (id, email) VALUES ($1, $2)", [gm, "gm@example.test"]));
  for (const [w, item] of [[wa, itemA], [wb, itemB]] as const)
    await withContext(db.pool, { worldId: w, userId: gm, as: "gm" }, async (_, c) => {
      await c.query("INSERT INTO world (id, gm_user_id, name, system_id) VALUES ($1, $2, 'W', 'turn-of-the-century')", [w, gm]);
      await c.query("INSERT INTO layer (world_id, id, kind, scope_id) VALUES ($1, $1, 'world', $1)", [w]);
      await c.query("INSERT INTO artifact (world_id, id, kind, origin_layer_id, author_user_id, author_role) VALUES ($1, $2, 'item', $1, $3, 'gm')", [w, item, gm]);
      await c.query(
        "INSERT INTO revision (world_id, artifact_id, layer_id, number, fields, gm_fields, shape_version, author_user_id) VALUES ($1, $2, $1, 1, $3, $4, 1, $5)",
        [w, item, { name: "Dagger" }, { secret: "cursed" }, gm],
      );
      await c.query(
        "INSERT INTO link (world_id, layer_id, id, from_artifact_id, kind, to_artifact_id, gm_only, number) VALUES ($1, $1, $2, $3, 'holds', $3, true, 1)",
        [w, newId(), item],
      );
    });
});

const count = (rows: { n: string }[]) => Number(rows[0]!.n);

test("a context sees only its own world's rows, even with raw SQL that asks for everything", async () => {
  await withContext(db.pool, { worldId: wa, userId: gm, as: "gm" }, async (_, c) => {
    const { rows } = await c.query("SELECT DISTINCT world_id FROM revision");
    assert.deepEqual(rows.map((r) => r.world_id), [wa]);
    assert.equal(count((await c.query("SELECT count(*) AS n FROM artifact WHERE id = $1", [itemB])).rows), 0);
  });
  const { rows } = await db.ownerPool.query("SELECT count(*) AS n FROM revision");
  assert.equal(count(rows), 2, "both are stored: the policy hides one, nothing is missing");
});

test("a context can't write into another world, nor point a row into one", async () => {
  await assert.rejects(
    withContext(db.pool, { worldId: wa, userId: gm, as: "gm" }, (_, c) =>
      c.query("INSERT INTO layer (world_id, id, kind, scope_id) VALUES ($1, $2, 'world', $1)", [wb, newId()])),
    /row-level security/,
  );
  await assert.rejects(
    withContext(db.pool, { worldId: wa, userId: gm, as: "gm" }, (_, c) =>
      c.query("INSERT INTO link (world_id, layer_id, id, from_artifact_id, kind, to_artifact_id, number) VALUES ($1, $1, $2, $3, 'holds', $4, 1)", [wa, newId(), itemA, itemB])),
    /foreign key/,
    "the world is in every key (D4): a reference into another world can't exist",
  );
});

test("without a world in its context, a transaction sees no world's rows; settings end with the transaction", async () => {
  await withContext(db.pool, { worldId: wa, userId: gm, as: "gm" }, async () => {});
  for (let i = 0; i < 3; i++) // the pool hands back the same connections
    await withContext(db.pool, {}, async (_, c) => {
      assert.equal(count((await c.query("SELECT count(*) AS n FROM artifact")).rows), 0);
      assert.equal((await c.query("SELECT current_setting('app.world_id', true) AS w")).rows[0].w, "");
    });
});

test("history is append-only: the application can't update or delete a revision, an artifact or a link", async () => {
  for (const sql of ["UPDATE revision SET fields = '{}'", "DELETE FROM revision", "DELETE FROM artifact", "UPDATE link SET kind = 'x'"])
    await assert.rejects(withContext(db.pool, { worldId: wa, userId: gm, as: "gm" }, (_, c) => c.query(sql)), /permission denied/, sql);
});

test("a player's role reads the views without GM-only parts, never the tables that have them (D24)", async () => {
  await withContext(db.pool, { worldId: wa, userId: gm, as: "player" }, async (_, c) => {
    const { rows } = await c.query("SELECT * FROM player_revision");
    assert.equal(rows.length, 1);
    assert.equal("gm_fields" in rows[0], false);
    assert.equal(count((await c.query("SELECT count(*) AS n FROM player_link")).rows), 0, "the GM-only link isn't there");
  });
  for (const sql of ["SELECT gm_fields FROM revision", "SELECT * FROM link"])
    await assert.rejects(withContext(db.pool, { worldId: wa, userId: gm, as: "player" }, (_, c) => c.query(sql)), /permission denied/, sql);
  await withContext(db.pool, { worldId: wb, userId: gm, as: "player" }, async (_, c) => {
    assert.deepEqual((await c.query("SELECT artifact_id FROM player_revision")).rows.map((r) => r.artifact_id), [itemB], "views keep the world policy");
  });
});

test("what a user opened last is theirs alone: another user's context neither reads nor writes it (F1)", async () => {
  const other = newId<UserId>();
  await withContext(db.pool, {}, (_, c) => c.query("INSERT INTO app_user (id, email) VALUES ($1, $2)", [other, "other@example.test"]));
  await withContext(db.pool, { userId: gm }, (_, c) => c.query("INSERT INTO user_opened (user_id, world_id) VALUES ($1, $2)", [gm, wa]));
  const seen = await withContext(db.pool, { userId: other }, async (_, c) => (await c.query("SELECT * FROM user_opened")).rowCount);
  assert.equal(seen, 0);
  const changed = await withContext(db.pool, { userId: other }, async (_, c) => (await c.query("UPDATE user_opened SET world_id = $1", [wb])).rowCount);
  assert.equal(changed, 0);
  await assert.rejects(withContext(db.pool, { userId: other }, (_, c) => c.query("INSERT INTO user_opened (user_id, world_id) VALUES ($1, $2)", [gm, wb])));
});
