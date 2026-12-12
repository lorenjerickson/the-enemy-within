/**
 * F2a's API: effects in a world and a campaign, the starter library given once, rules the engine can't run refused.
 * The same journeys run in memory and, end to end, on a fresh PostgreSQL database.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Effect, EffectFields } from "@wanderlust/contracts";
import { STARTER_EFFECTS } from "@wanderlust/engine/starterEffects";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";

type Stores = () => Promise<{ repos?: Parameters<typeof setUp>[2]; drop: () => Promise<void> }>;
const inMemory: Stores = async () => ({ drop: async () => {} });
const onPostgres: Stores = async () => {
  const db = await freshDatabase();
  return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() };
};

const lifecycle = {
  applySaveAttr: "", applySaveDc: 12, applySaveOutcome: "negates", saveAttr: "fortitude", saveDc: 13, saveWhen: "end",
  saveAction: false, endsOnDamage: false, endsOnAttack: false, endsOnTrigger: false, concentration: false, reapply: "refresh", stackLimit: 0,
} as const;
const withered: EffectFields = {
  name: "Withered", description: "A creeping rot.", duration: { n: 3, unit: "rounds" }, ...lifecycle,
  rules: [{ when: "hit_by_source", outcome: "add", dice: "1d6", type: "necrotic" }],
};

for (const [where, stores] of [["in memory", inMemory], ["on PostgreSQL", onPostgres]] as const) {
  async function world() {
    const s = await stores();
    const t0 = await setUp([], undefined, s.repos);
    const t = { ...t0, app: { close: async () => { await t0.app.close(); await s.drop(); } } };
    const loren = await t.token("email|loren", "loren@example.test");
    await t.call("/me", loren);
    const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
    return { ...t, loren, w };
  }

  test(`${where}: a world's first look gives it the starter library, once; the GM can delete one for good`, async () => {
    const t = await world();
    try {
      const first = await t.call(`/worlds/${t.w}/effects`, t.loren);
      assert.equal(first.status, 200);
      const effects = first.body as Effect[];
      assert.deepEqual(effects.map((e) => e.fields.name), STARTER_EFFECTS.map((e) => e.name).sort((a, b) => a.localeCompare(b)));
      const prone = effects.find((e) => e.fields.name === "Prone")!;
      assert.ok(prone.sentences.some((s) => s.toLowerCase().includes("halved")), prone.sentences.join(" | "));
      const gone = await t.call(`/worlds/${t.w}/effects/${prone.id}`, t.loren, { method: "DELETE", ifMatch: prone.revision });
      assert.equal(gone.status, 204);
      const again = (await t.call(`/worlds/${t.w}/effects`, t.loren)).body as Effect[];
      assert.equal(again.length, effects.length - 1);
      assert.equal(again.some((e) => e.fields.name === "Prone"), false);
    } finally { await t.app.close(); }
  });

  test(`${where}: an effect is written as sentences, read back, changed in a campaign and reverted`, async () => {
    const t = await world();
    try {
      const made = await t.call(`/worlds/${t.w}/effects`, t.loren, { method: "POST", json: { fields: withered } });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const e = made.body as Effect;
      assert.deepEqual(e.sentences, ["When the source hits you, add 1d6 necrotic damage."]);
      assert.deepEqual([e.fields.duration, e.fields.saveDc, e.origin], [{ n: 3, unit: "rounds" }, 13, "world"]);
      const aura = await t.call(`/worlds/${t.w}/effects`, t.loren, { method: "POST", json: { fields: { ...withered, name: "Rot aura", rules: [{ when: "aura", radius: 10, who: "enemy", effect: "Withered" }] } } });
      assert.equal(aura.status, 201, JSON.stringify(aura.body));
      await t.call(`/worlds/${t.w}/versions`, t.loren, { method: "POST", json: {} });
      const c = (await t.call(`/worlds/${t.w}/campaigns`, t.loren, { method: "POST", json: { name: "C" } })).body.id as string;
      const base = `/worlds/${t.w}/campaigns/${c}/effects/${e.id}`;
      const seen = (await t.call(base, t.loren)).body as Effect;
      const changed = await t.call(base, t.loren, { method: "PATCH", json: { fields: { saveDc: 15 } }, ifMatch: seen.revision });
      assert.equal(changed.status, 200, JSON.stringify(changed.body));
      assert.deepEqual([changed.body.fields.saveDc, changed.body.origin], [15, "changed-here"]);
      const back = await t.call(`${base}/overlay`, t.loren, { method: "DELETE", ifMatch: changed.body.revision });
      assert.deepEqual([back.body.fields.saveDc, back.body.origin], [13, "world"]);
    } finally { await t.app.close(); }
  });

  test(`${where}: a rule the game can't run is refused, saying which and why`, async () => {
    const t = await world();
    try {
      const post = (rules: EffectFields["rules"]) => t.call(`/worlds/${t.w}/effects`, t.loren, { method: "POST", json: { fields: { ...withered, rules } } });
      const blank = await post([{ when: "hit_by_source", outcome: "add", type: "necrotic" }]);
      assert.equal(blank.status, 400);
      assert.match(blank.body.message, /^Rule 1: fill in/);
      const unknown = await post([withered.rules[0]!, { when: "aura", radius: 10, who: "enemy", effect: "Nowhere" }]);
      assert.equal(unknown.status, 400);
      assert.match(unknown.body.message, /^Rule 2: there's no effect called "Nowhere" here/);
      const choice = await post([{ when: "sometimes" }]);
      assert.equal(choice.status, 400);
    } finally { await t.app.close(); }
  });
}
