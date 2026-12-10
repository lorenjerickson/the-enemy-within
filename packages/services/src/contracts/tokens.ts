import { test } from "node:test";
import assert from "node:assert/strict";
import type { CharacterId, CreatureId, LevelId } from "@wanderlust/domain";
import type { TokenRepository } from "../tokens.ts";
import type { CampaignScope } from "../scope.ts";

/** What every TokenRepository must do, whatever stores it. `level` gives a new map level; the creature and character are named. */
export function tokensContract(name: string, repo: () => TokenRepository, scope: CampaignScope, level: () => LevelId, creature: () => { id: CreatureId; name: string }, character: () => { id: CharacterId; name: string }): void {
  test(`${name}: tokens come back on their level, in the order placed, named for who they are`, () => {
    const r = repo(), at = level(), cr = creature(), ch = character();
    const a = r.addToken(scope, at, { creatureId: cr.id }, 2, 3), b = r.addToken(scope, at, { characterId: ch.id }, 4, 5);
    assert.deepEqual(r.tokens(scope, at).map((t) => [t.id, t.levelId, t.creatureId, t.characterId, t.name, t.col, t.row]), [[a, at, cr.id, null, cr.name, 2, 3], [b, at, null, ch.id, ch.name, 4, 5]]);
    assert.deepEqual(((t) => [t?.allegiance, t?.hp, t?.currentHealth])(r.token(scope, a)), [null, null, null], "a new token: allegiance by kind, health not rolled yet");
    r.setAllegiance(scope, a, "neutral");
    assert.equal(r.token(scope, a)?.allegiance, "neutral");
  });

  test(`${name}: a token moves, to another level too, and goes`, () => {
    const r = repo(), here = level(), there = level(), cr = creature();
    const a = r.addToken(scope, here, { creatureId: cr.id }, 0, 0);
    r.moveToken(scope, a, here, 6, 7);
    assert.deepEqual(((t) => [t?.col, t?.row])(r.token(scope, a)), [6, 7]);
    r.moveToken(scope, a, there, 1, 1);
    assert.deepEqual([r.tokens(scope, here).length, r.token(scope, a)?.levelId], [0, there]);
    r.removeToken(scope, a);
    assert.equal(r.token(scope, a), undefined);
  });
}
