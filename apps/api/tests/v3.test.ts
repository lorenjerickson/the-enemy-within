import { test } from "node:test";
import assert from "node:assert/strict";
import { TURN_OF_THE_CENTURY } from "@wanderlust/domain";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { Outbox } from "../src/mail/mailer.ts";
import { setUp } from "./helpers.ts";

for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`V3 ${where}: a designer adds a kind of their own, its data and an event, and writes a rule on it`, async () => {
    const s = await stores();
    const t = await setUp([], new Outbox(), s.repos);
    try {
      const loren = await t.token("email|loren", "loren@example.test");
      const me = (await t.call("/me", loren)).body;
      await t.call(`/admin/users/${me.id}/roles/designer`, loren, { method: "PUT" });
      const sw = (await t.call("/systems", loren, { method: "POST", json: { name: "Saltwater", from: TURN_OF_THE_CENTURY } })).body;
      const names = sw.attributes.map((a: { name: string }) => a.name);
      let rev = (await t.call(`/systems/${sw.id}/attributes`, loren, { method: "PUT", json: { attributes: [...names, "resolve"], revision: sw.revision } })).body.revision;

      const kind = await t.call(`/systems/${sw.id}/kinds`, loren, { method: "POST", json: { name: "Omen", revision: rev } });
      assert.equal(kind.status, 201, JSON.stringify(kind.body));
      assert.ok(kind.body.kinds.some((k: { id: string; mine: boolean }) => k.id === "omen" && k.mine));
      const again = await t.call(`/systems/${sw.id}/kinds`, loren, { method: "POST", json: { name: "omen", revision: kind.body.revision } });
      assert.deepEqual([again.status, again.body.message], [400, "There's already a kind called Omen."]);

      const fields = await t.call(`/systems/${sw.id}/kinds/omen/fields`, loren, { method: "PUT", json: { revision: kind.body.revision, fields: [
        { name: "strength", type: "int" }, { name: "clarity", type: "enum", values: ["faint", "clear", "dire"] }, { name: "belongs to", type: "character" }] } });
      assert.equal(fields.status, 200, JSON.stringify(fields.body));
      const platform = await t.call(`/systems/${sw.id}/kinds/character/fields`, loren, { method: "PUT", json: { revision: fields.body.revision, fields: [] } });
      assert.equal(platform.status, 400);

      const ev = await t.call(`/systems/${sw.id}/events`, loren, { method: "POST", json: { revision: fields.body.revision, event: {
        phrase: "an omen is revealed", owner: { role: "omen", kind: "omen" }, others: [{ role: "character", kind: "character" }], fields: [{ name: "how clearly", type: "int" }] } } });
      assert.equal(ev.status, 201, JSON.stringify(ev.body));
      const omen = ev.body.kinds.find((k: { id: string }) => k.id === "omen");
      assert.deepEqual(omen.events.map((e: { name: string; phrase: string; owner: string }) => [e.name, e.phrase, e.owner]), [["OmenRevealed", "an omen is revealed", "omen"]]);
      rev = ev.body.revision;

      const phrased = await t.call(`/systems/${sw.id}/events/DamageDealt/phrase`, loren, { method: "PUT", json: { phrase: "a character takes harm", revision: rev } });
      assert.equal(phrased.status, 200);
      rev = phrased.body.revision;

      const start = (await t.call(`/systems/${sw.id}/write?when=OmenRevealed&who=character`, loren)).body;
      assert.equal(start.phrase, "an omen is revealed");
      const rule = await t.call(`/systems/${sw.id}/rules`, loren, { method: "POST", json: { revision: rev, sentence: {
        name: "Omen weighs on Resolve", when: "OmenRevealed", who: "character", change: { value: "resolve", way: "lose", amount: { number: 1 } } } } });
      assert.equal(rule.status, 201, JSON.stringify(rule.body));
      assert.equal(rule.body.words[0], "When an omen is revealed (about the character),");

      const tried = await t.call(`/systems/${sw.id}/sandbox/happen`, loren, { method: "POST", json: {
        given: [{ character: "Ada" }, { character: "Omen 1", kind: "omen" }], event: "OmenRevealed", with: { omen: "Omen 1", character: "Ada", howClearly: 2 } } });
      assert.equal(tried.status, 201, JSON.stringify(tried.body));
      assert.equal(tried.body.log[0].words, "An omen is revealed.");

      const diagram = { version: 1, cards: [{ id: "trap", name: "Trap", kind: "entity", position: { x: 50, y: 70 }, rows: [] }], wires: [] };
      const save = () => t.call(`/systems/${sw.id}/diagram`, loren, { method: "PUT", json: { revision: rule.body.system.revision, diagram } });
      assert.equal((await save()).status, 200);
      assert.equal((await save()).status, 409);
      const loaded = (await t.call(`/systems/${sw.id}`, loren)).body;
      assert.deepEqual({ ...loaded.diagram, cards: loaded.diagram.cards.filter((c: { app?: string }) => !c.app) }, diagram);
      assert.ok(loaded.written.some((r: {id:string}) => r.id === rule.body.id));
      const stale = await t.call(`/systems/${sw.id}/kinds`, loren, { method: "POST", json: { name: "Relic", revision: rev } });
      assert.equal(stale.status, 409);
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}
