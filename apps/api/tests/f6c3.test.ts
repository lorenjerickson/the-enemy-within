// F6c3: hazards a walk sets off land on the walker through the system: a player's character is asked for the save
// (two hazards, two rolls); the damage lands when the roll comes in, halved or avoided on a made save; the GM's
// creatures are rolled now; the old words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { askWords, hazardRolled, hazardsLand, landWords } from "../src/f6c.hazards.ts";

const hazards: Record<string, unknown> = {
  pit: { name: "Spike pit", damage: "6", start: "dormant", stops: true, save: { ability: "Agility", dc: 12, half: true } },
  darts: { name: "Dart wall", damage: "4", start: "active", stops: false, save: { ability: "Agility", dc: 12, half: false } },
  fire: { name: "Fire", damage: "5", start: "active", save: null },
};
const repos = (played: boolean) => ({
  authoring: {
    get: async (_s: unknown, kind: string, id: string) => (kind === "hazard" ? (hazards[id] ? { fields: hazards[id] } : undefined)
      : kind === "character" ? { fields: { name: "Wren", attributes: { agility: 10 } }, links: [] } : kind === "creature" ? { fields: { attributes: { agility: 1 } }, links: [] } : undefined),
  },
  scopes: { world: async () => ({ gmUserId: "gm", systemId: "turn-of-the-century" }), prove: async (_u: unknown, a: unknown) => a, runPlayers: async () => (played ? [{ userId: "ada", characterId: "wren", joinedAt: new Date() }] : []) },
  accounts: { byId: async () => ({ name: "Ada" }) },
  runs: { read: async () => [{ event: { type: "CharacterHealthRolled", id: "wren", name: "Wren", dice: "", rolls: [], plus: 20, max: 20 } }], current: async () => ({ state: { status: "in-session", lobby: null } }) },
}) as never;
const s = { worldId: "w", campaignId: "c", runId: "r", userId: "ada", as: "player" } as never;
const wren = { id: "tok", level: "l", at: { x: 0, y: 0 }, name: "Wren", of: { kind: "character", id: "wren" }, from: "party" } as never;

test("F6c3: two hazards asking the same Agility save are two rolls, asked of the player, with the old words", async () => {
  const out = await hazardsLand(repos(true), s, wren, [{ id: "pit", when: "enter" }, { id: "darts", when: "enter" }]);
  const asked = out.filter((e) => e.type === "RollAsked") as { source: string; roll: string; purpose: string; player: string; dc: number }[];
  assert.equal(asked.length, 2);
  assert.notEqual(asked[0]!.source, asked[1]!.source);
  assert.deepEqual(asked.map((a) => [a.roll, a.player, a.dc]), [["save:agility", "ada", 12], ["save:agility", "ada", 12]]);
  assert.deepEqual(asked.map((a) => a.purpose), ["You activated a trap (Spike pit)! Roll your Agility save. You stop where you are.", "You walk into Dart wall! Roll your Agility save."]);
  assert.ok(!out.some((e) => e.type === "CharacterHealthSet"), "no damage before the roll");
});

test("F6c3: the roll comes in: half on a made save, none where a save avoids it, all of it on a failed one", async () => {
  const at = (source: string, total: number) => hazardRolled(repos(true), s, { source, character: "wren", name: "Wren" }, total, null);
  const half = (await at("hazard:pit:enter:w1", 15))!, avoid = (await at("hazard:darts:enter:w1", 15))!, fail = (await at("hazard:pit:enter:w2", 3))!;
  const health = (r: typeof half) => (r.events.find((e) => e.type === "CharacterHealthSet") as { current: number } | undefined)?.current;
  assert.deepEqual([health(half), health(avoid), health(fail)], [17, 20, 14]);
  assert.equal(half.outcome, "You activated a trap (Spike pit)! You partly get clear but are hurt: minor (-3), you stop where you are.");
  assert.equal(avoid.outcome, "You walk into Dart wall! You get clear.");
  assert.equal(fail.outcome, "You activated a trap (Spike pit)! You're hurt: moderate (-6), you stop where you are.");
  const line = fail.events.find((e) => e.type === "HazardLanded") as { save: unknown; amount: number };
  assert.deepEqual([line.save, line.amount], [{ attribute: "agility", total: 3, dc: 12, saved: false }, 6]);
});

test("F6c3: no save, or the GM's creature: it lands at once", async () => {
  const fire = await hazardsLand(repos(true), s, wren, [{ id: "fire", when: "enter" }]);
  assert.deepEqual(fire.map((e) => e.type), ["HazardLanded", "CharacterHealthSet"]);
  const guard = { ...(wren as object), name: "Guard", of: { kind: "creature", id: "g" } } as never;
  const caught = await hazardsLand(repos(false), s, guard, [{ id: "pit", when: "enter" }]);
  assert.deepEqual(caught.map((e) => e.type), ["HazardLanded"], "rolled by the server now (a creature's health isn't kept in the run yet)");
  assert.equal(typeof (caught[0] as { save: { total: number } }).save.total, "number");
});

test("F6c3: the old words", () => {
  assert.equal(askWords({ name: "Pit", start: "dormant" }, "agility"), "You activated a trap (Pit)! Roll your Agility save.");
  assert.equal(landWords({ name: "Pit", start: "active" }, { saved: false, amount: 0, down: false, max: 10 }), "You walk into Pit! It does you no harm.");
  assert.equal(landWords({ name: "Pit", start: "dormant" }, { saved: false, amount: 9, down: true, max: 10 }), "You activated a trap (Pit)! You're hurt: grievous (-9), and you go down.");
});
