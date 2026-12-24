import { test } from "node:test";
import assert from "node:assert/strict";
import { TURN_OF_THE_CENTURY } from "@wanderlust/domain";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { Outbox } from "../src/mail/mailer.ts";
import { setUp } from "./helpers.ts";

type Values = { id: string; values: { value: string }[] };
for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`Canvas enums ${where}: the drawing and the system's lists are saved together, or not at all`, async () => {
    const s = await stores();
    const t = await setUp([], new Outbox(), s.repos);
    try {
      const loren = await t.token("email|loren", "loren@example.test");
      const me = (await t.call("/me", loren)).body;
      await t.call(`/admin/users/${me.id}/roles/designer`, loren, { method: "PUT" });
      const sw = (await t.call("/systems", loren, { method: "POST", json: { name: "Saltwater", from: TURN_OF_THE_CENTURY } })).body;
      const read = async () => (await t.call(`/systems/${sw.id}`, loren)).body;
      const values = (sys: { lists: Values[] }, id: string) => sys.lists.find((l) => l.id === id)?.values.map((v) => v.value);
      const damage = values(sw, "damageType")!;
      const card = (id: string, name: string, vs: string[], list?: string) => ({ id, name, kind: "enum", position: { x: 0, y: 0 }, ...(list ? { list } : {}),
        rows: vs.map((v) => ({ id: `${id}-${v}`, group: "Values", name: v, type: "" })) });
      const weapon = { id: "w", name: "Weapon", kind: "entity", position: { x: 0, y: 0 }, rows: [{ id: "w-d", group: "Fields", name: "damage", type: "Damage types", fieldType: { kind: "enum", id: "d" } }] };
      const save = (revision: number, cards: object[]) => t.call(`/systems/${sw.id}/diagram`, loren, { method: "PUT", json: { revision, diagram: { version: 1, cards, wires: [] } } });

      const saved = await save(sw.revision, [weapon, card("d", "Damage types", [...damage, "brine"], "damageType"), card("m", "Moon phase", ["new", "full"])]);
      assert.equal(saved.status, 200, JSON.stringify(saved.body));
      const after = await read();
      assert.deepEqual(values(after, "damageType"), [...damage, "brine"]);
      assert.deepEqual(values(after, "moonPhase"), ["new", "full"]);
      assert.deepEqual(after.diagram.cards[0], weapon);
      assert.equal(after.diagram.cards[2].list, "moonPhase");

      // One part refused: neither the new value nor the drawing is kept.
      const refused = await save(after.revision, [weapon, card("d", "Damage types", damage.filter((v) => v !== "fire"), "damageType"), card("m", "Moon phase", ["new", "full", "waning"])]);
      assert.equal(refused.status, 400);
      assert.match(refused.body.message, /Fire is used by/);
      assert.deepEqual(await read(), after);

      // The Lists page changes the same list; the canvas shows it, and a save from before it is refused.
      const listed = await t.call(`/systems/${sw.id}/lists/moonPhase`, loren, { method: "PUT", json: { values: ["full", "dark"], revision: after.revision } });
      assert.equal(listed.status, 200, JSON.stringify(listed.body));
      assert.deepEqual(listed.body.diagram.cards[2].rows.map((r: { name: string }) => r.name), ["full", "dark"]);
      assert.equal((await save(after.revision, [weapon, card("d", "Damage types", damage, "damageType")])).status, 409);
      assert.deepEqual(await read(), listed.body);
      const locked = await t.call(`/systems/${sw.id}/lists/rarity`, loren, { method: "PUT", json: { values: ["odd"], revision: listed.body.revision } });
      assert.equal(locked.status, 400);
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}
