/**
 * `pnpm db:demo` (G1 task 14): a short script against the local database that shows what G1 built. Two GMs each make
 * a world; one authors an item, publishes, makes a campaign that overlays the item's weight and reads it folded; a
 * stale edit is a conflict; a removal leaves a tombstone; the other GM sees none of it, even with raw SQL.
 * Needs `pnpm db:up` and `pnpm db:migrate`. Each run makes new people and worlds, so it can be run again.
 */
import { isServiceError } from "@wanderlust/services";
import { postgresRepositories } from "./repositories.ts";
import { makePool, withContext } from "./tx.ts";

const pool = makePool();
const { accounts, scopes, authoring } = postgresRepositories(pool);
const tag = Math.random().toString(36).slice(2, 7);
const say = (s: string) => console.log(s);
const show = (o: unknown) => JSON.stringify(o);

try {
  const mira = await accounts.create(`mira-${tag}@example.test`, ["gm"]);
  const oren = await accounts.create(`oren-${tag}@example.test`, ["gm"]);
  say(`Two GMs: ${mira.email} and ${oren.email}.`);

  const valdris = await scopes.createWorld(mira.id, `Valdris ${tag}`);
  const ashfall = await scopes.createWorld(oren.id, `Ashfall ${tag}`);
  say(`Each makes a world: Valdris (Mira's) and Ashfall (Oren's).`);

  const dagger = await authoring.create(valdris, { kind: "item", fields: { name: "Dagger", weight: 1 }, gmFields: { secret: "cursed" } });
  say(`Mira authors an item in Valdris: ${show(dagger.fields)}, GM-only ${show(dagger.gmFields)}, revision ${dagger.base}.`);
  const v1 = await authoring.publish(valdris);
  say(`She publishes Valdris version ${v1.number}.`);

  const campaign = await scopes.createCampaign(valdris, "The Long Road");
  say(`She makes a campaign, The Long Road, pinned to version ${v1.number}.`);
  const seen = await authoring.get(campaign, "item", dagger.id);
  const overlaid = await authoring.revise(campaign, "item", dagger.id, seen!.base, { fields: { weight: 3 } });
  say(`In the campaign she makes the dagger heavier. Folded there: ${show(overlaid.fields)}.`);
  say(`In the world it's unchanged: ${show((await authoring.get(valdris, "item", dagger.id))!.fields)}.`);

  const edited = await authoring.revise(valdris, "item", dagger.id, dagger.base, { fields: { name: "Old Dagger" } });
  say(`She renames it in the world (revision ${edited.base}).`);
  try {
    await authoring.revise(valdris, "item", dagger.id, dagger.base, { fields: { name: "Rusty Dagger" } });
  } catch (e) {
    if (!isServiceError(e, "conflict")) throw e;
    say(`An edit made from revision ${dagger.base}, now stale, is refused: ${e.kind}.`);
  }

  await authoring.remove(valdris, "item", dagger.id, edited.base);
  say(`She removes it from the world: get() now gives ${show(await authoring.get(valdris, "item", dagger.id))}.`);
  const rows = await withContext(pool, { worldId: valdris.worldId, userId: mira.id, as: "gm" }, async (_, c) =>
    (await c.query("SELECT number, tombstone FROM revision r JOIN layer l ON l.id = r.layer_id WHERE artifact_id = $1 AND l.kind = 'world' ORDER BY number", [dagger.id])).rows);
  say(`Its history stays, ending in a tombstone: ${rows.map((r) => `${r.number}${r.tombstone ? " (tombstone)" : ""}`).join(", ")}.`);

  say(`Oren lists items in Ashfall: ${show(await authoring.list(ashfall, "item"))}.`);
  const peek = await withContext(pool, { worldId: ashfall.worldId, userId: oren.id, as: "gm" }, async (_, c) =>
    (await c.query("SELECT count(*)::int AS n FROM revision WHERE artifact_id = $1", [dagger.id])).rows[0].n);
  say(`Raw SQL as the application, in Oren's world, asking for the dagger's revisions by id: ${peek} rows.`);
  try {
    await scopes.prove(oren.id, { worldId: valdris.worldId }, "gm");
  } catch (e) {
    if (!isServiceError(e)) throw e;
    say(`Oren asking to act as Valdris's GM: ${e.kind}.`);
  }
} finally {
  await pool.end();
}
