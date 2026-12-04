import { test } from "node:test";
import assert from "node:assert/strict";
import type { CharacterId, ItemId, RankId, UserId } from "@tew/domain";
import { charactersService, type CharacterFields } from "@tew/services/characters";
import { SINGLE } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { sqliteCharacters } from "@/lib/db/charactersRepository";
import { sqliteItems } from "@/lib/db/catalogRepository";
import { item } from "../db/seed";

const sheet = (name: string, o: Partial<CharacterFields> = {}) => ({ startedFrom: null, name, description: "", image: null, tokenOverhead: null, tokenSide: null, height: 1.7, type: "humanoid", attributes: {}, equipment: {}, health: "1d6", movement: {}, ...o }) as never as CharacterFields;
const user = (name: string) => Number(db.prepare("INSERT INTO users (name, username, password_hash) VALUES (?, ?, 'x')").run(name, name.toLowerCase()).lastInsertRowid) as UserId;
const rank = () => Number(db.prepare("INSERT INTO ranks (name) VALUES ('Detective')").run().lastInsertRowid) as RankId;

test("a player's characters, the party and who holds a rank are read from the characters", () => {
  const chars = charactersService(sqliteCharacters), bea = user("Bea's player"), detective = rank();
  const a = chars.saveCharacter(SINGLE, null, null, sheet("Bea")), b = chars.saveCharacter(SINGLE, null, null, sheet("Al"));
  chars.setPlayer(SINGLE, a, bea);
  chars.setInParty(SINGLE, b, true);
  chars.setRank(SINGLE, a, detective);
  assert.deepEqual(chars.charactersOf(SINGLE, bea).map((c) => c.name), ["Bea"]);
  assert.deepEqual(chars.party(SINGLE).map((c) => c.name), ["Al"]);
  assert.deepEqual(chars.atRank(SINGLE, detective).map((c) => c.name), ["Bea"]);
});

test("health is rolled from the formula the first time, then kept; saved as whole numbers", () => {
  const chars = charactersService(sqliteCharacters);
  const id = chars.saveCharacter(SINGLE, null, null, sheet("Cy", { health: "12" }));
  assert.deepEqual(chars.health(SINGLE, id), { current: 12, maximum: 12, temporary: 0 });
  chars.saveHealth(SINGLE, id, { current: 4.6, maximum: -2, temporary: -1 });
  assert.deepEqual(chars.health(SINGLE, id), { current: 5, maximum: 0, temporary: 0 });
});

test("a container fills stacks with room first, then free slots; can't hold itself; takeCarried draws from whichever has it", () => {
  const pack = item({ name: "Pack", capacity: 2 }) as ItemId, ammo = item({ name: "Ammo", maxStack: 10 }) as ItemId, rope = item({ name: "Rope" }) as ItemId;
  const chars = charactersService(sqliteCharacters, (s, id) => sqliteItems.item(s, id));
  const id: CharacterId = chars.saveCharacter(SINGLE, null, null, sheet("Dee", { equipment: { back: pack } }));
  assert.equal(chars.addToContainer(SINGLE, id, pack, ammo, 15), 0);
  assert.equal(chars.addToContainer(SINGLE, id, pack, ammo, 7), 2, "5 top up the second stack, 2 left over: no free slot");
  assert.equal(chars.addToContainer(SINGLE, id, pack, pack, 1), 1, "a container can't go inside itself");
  assert.deepEqual(chars.containers(SINGLE, id).map((c) => [c.slot, c.container.id, c.stacks.map((x) => x.qty)]), [["back", pack, [10, 10]]]);
  assert.equal(chars.takeCarried(SINGLE, id, ammo), pack);
  assert.equal(chars.takeCarried(SINGLE, id, rope), null);
  assert.deepEqual(chars.containers(SINGLE, id)[0].stacks.map((x) => x.qty), [9, 10]);
});
