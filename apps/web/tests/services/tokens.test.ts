import { test } from "node:test";
import assert from "node:assert/strict";
import type { CharacterId, CreatureId, LevelId, TokenId } from "@tew/domain";
import { tokensService } from "@tew/services/tokens";
import { db } from "@/lib/db/connection";
import { sqliteTokens } from "@/lib/db/tokensRepository";
import { character, creature, level, RUN } from "../db/seed";

let n = 0;
const fresh = () => ({ L: level(`L${++n}`) as LevelId, rat: creature(`Rat ${n}`) as CreatureId, annis: character(`Annis ${n}`) as CharacterId });

test("placing a character again on a level moves its one token there; it sees from where it stands", () => {
  const seen: number[] = [], tokens = tokensService(sqliteTokens, { sighted: (_s, id) => void seen.push(id), leftLevel: () => {} }), { L, annis } = fresh();
  tokens.placeCharacter(RUN, L, annis, 0, 0);
  const again = tokens.placeCharacter(RUN, L, annis, 3, 3);
  assert.deepEqual(tokens.tokens(RUN, L).map((t) => [t.id, t.col]), [[again, 3]]);
  assert.equal(seen.length, 2);
});

test("taking a token to another level leaves the encounter on the one it was on; a move on the level doesn't", () => {
  const left: [number, number][] = [], tokens = tokensService(sqliteTokens, { sighted: () => {}, leftLevel: (_s, id, from) => void left.push([id, from]) });
  const { L, rat } = fresh(), there = level(`There ${n}`) as LevelId;
  const t = tokens.placeCreature(RUN, L, rat, 0, 0);
  tokens.move(RUN, t, 2, 2);
  tokens.moveToLevel(RUN, t, there, 5, 5);
  assert.deepEqual(left, [[t, L]]);
  assert.deepEqual(((x) => [x?.levelId, x?.col])(tokens.token(RUN, t)), [there, 5]);
});

test("same-named tokens are numbered; who's at 0 health or below is down; an allegiance the GM can't set goes back to by kind", () => {
  const tokens = tokensService(sqliteTokens), { L, rat, annis } = fresh();
  const a = tokens.placeCreature(RUN, L, rat, 0, 0), b = tokens.placeCreature(RUN, L, rat, 1, 0), c = tokens.placeCharacter(RUN, L, annis, 2, 0);
  assert.deepEqual([...tokens.labels(RUN, L).values()], [`Rat ${n} 1`, `Rat ${n} 2`, `Annis ${n}`]);
  db.prepare("UPDATE run_tokens SET hp = 0 WHERE id = ?").run(a);
  db.prepare("UPDATE run_characters SET hp = 4 WHERE id = ?").run(annis);
  assert.deepEqual([...tokens.down(RUN, L)], [a as TokenId]);
  tokens.setAllegiance(RUN, b, "party");
  tokens.setAllegiance(RUN, c, "friendly");
  assert.deepEqual([tokens.token(RUN, b)?.allegiance, tokens.token(RUN, c)?.allegiance], ["party", null]);
});
