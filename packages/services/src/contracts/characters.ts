import { test } from "node:test";
import assert from "node:assert/strict";
import type { CreatureId, ItemId, RankId, UserId } from "@wanderlust/domain";
import type { CharacterFields, CharacterRepository } from "../characters.ts";
import type { RunScope } from "../scope.ts";

const SHEET: CharacterFields = {
  startedFrom: null, name: "Annis", description: "a locksmith", image: null, tokenOverhead: null, tokenSide: null, height: 1.6, type: "humanoid",
  attributes: { might: 10, intellect: 14, wisdom: 12, charisma: 11, fortitude: 10, sanity: 13, agility: 12 }, equipment: {}, health: "2d6+8",
  movement: Object.fromEntries(["walking", "running", "swimming", "climbing", "crawling", "jumping", "flying"].map((m) => [m, { value: 0, dist: "ft", per: "round" }])) as never,
};

/**
 * What every CharacterRepository must do, whatever stores it. `creature` gives a creature a character can be an instance
 * of, with its hit dice: a character's guardrails (type, hit dice, movement) are its template's (P5b-7d-2b-1).
 */
export function charactersContract(name: string, repo: () => CharacterRepository, scope: RunScope, creature: () => { id: CreatureId; name: string; health: string }, player: () => UserId, rank: () => RankId): void {
  test(`${name}: a character comes back as written, by name, in the world, started from a creature`, () => {
    const r = repo(), from = creature();
    const id = r.saveCharacter(scope, null, from.id, { ...SHEET, name: "Zed Quill" });
    const c = r.character(scope, id)!;
    assert.deepEqual([c.name, c.description, c.height, c.attributes.intellect, c.worldId, c.startedFrom, c.startedFromName], ["Zed Quill", "a locksmith", 1.6, 14, scope.worldId, from.id, from.name]);
    assert.equal(c.health, from.health, "its hit dice are its template's, whatever the sheet said");
    assert.deepEqual([c.playerId, c.rankId, c.tags, c.currentHealth, c.inParty], [null, null, [], null, false], "a new character: no player, rank, tags or health yet, not in the party");
    r.saveCharacter(scope, id, null, { ...SHEET, name: "Zed Quill", description: "a burglar" });
    assert.equal(r.character(scope, id)?.description, "a burglar");
    assert.ok(r.characters(scope).some((x) => x.id === id));
  });

  test(`${name}: a character's player, rank and party are kept; a character goes`, () => {
    const r = repo(), who = player(), held = rank();
    const id = r.saveCharacter(scope, null, creature().id, SHEET);
    r.setPlayer(scope, id, who);
    r.setRank(scope, id, held);
    r.setInParty(scope, id, true);
    assert.deepEqual(((c) => [c?.playerId, c?.rankId, c?.inParty])(r.character(scope, id)), [who, held, true]);
    r.removeCharacter(scope, id);
    assert.equal(r.character(scope, id), undefined);
  });

  test(`${name}: a character's health, attributes and tags are kept`, () => {
    const r = repo();
    const id = r.saveCharacter(scope, null, creature().id, SHEET);
    r.saveHealth(scope, id, { current: 7, maximum: 15, temporary: 3 });
    r.saveScriptState(scope, id, { attributes: { ...SHEET.attributes, might: 16 }, tags: ["strong"] });
    const c = r.character(scope, id)!;
    assert.deepEqual([c.currentHealth, c.attributes.might, c.tags], [{ current: 7, maximum: 15, temporary: 3 }, 16, ["strong"]]);
  });

  test(`${name}: stacks in a character's containers come back in order; topped up, taken from, gone when empty`, () => {
    const r = repo(), pack = 11 as ItemId, belt = 12 as ItemId, ammo = 13 as ItemId;
    const id = r.saveCharacter(scope, null, creature().id, SHEET);
    const a = r.addStack(scope, id, pack, ammo, 10);
    const b = r.addStack(scope, id, belt, ammo, 2);
    r.addToStack(scope, a, 5);
    assert.deepEqual(r.stacks(scope, id).map((s) => [s.id, s.containerId, s.itemId, s.qty]), [[a, pack, ammo, 15], [b, belt, ammo, 2]]);
    r.takeFromStack(scope, b, 1);
    r.takeFromStack(scope, a, 15);
    assert.deepEqual(r.stacks(scope, id).map((s) => [s.id, s.qty]), [[b, 1]]);
  });
}
