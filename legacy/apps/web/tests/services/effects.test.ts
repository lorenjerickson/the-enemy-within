import { test } from "node:test";
import assert from "node:assert/strict";
import { forRounds } from "@tew/engine/effects";
import type { EffectId } from "@tew/domain";
import { effectsService } from "@tew/services/effects";
import type { EffectFields } from "@tew/services/catalog";
import { SINGLE } from "@tew/services/scope";
import { NotAllowed } from "@tew/services/users";
import { sqliteActions, sqliteCreatures, sqliteEffects, sqliteItems, sqliteProfessions, sqliteRankGrants } from "@/lib/db/catalogRepository";

const world = { worldId: SINGLE.worldId };
const fields = (o: Partial<EffectFields> = {}): EffectFields => ({
  name: "Hobbled", description: "", modifiers: [{ kind: "speed", factor: 0.5 }], ...forRounds(2), saveAttr: "", saveDc: 12,
  applySaveAttr: "", applySaveDc: 12, applySaveOutcome: "negates", saveWhen: "end", saveAction: false, endsOnDamage: false, endsOnAttack: false,
  endsOnTrigger: false, concentration: false, reapply: "refresh", stackLimit: 0, ...o,
});

test("effects are added, saved and removed", () => {
  const s = effectsService(sqliteEffects);
  const id = s.save(world, null, fields());
  s.save(world, id, fields({ name: "Hobbled!", ...forRounds(4) }));
  assert.deepEqual([s.effect(world, id)?.name, s.effect(world, id)?.duration], ["Hobbled!", { n: 4, unit: "rounds" }]);
  s.remove(world, id);
  assert.equal(s.effect(world, id), undefined);
});

test("a built-in keeps its rules and key; its lifecycle is the GM's; it can't be deleted", () => {
  const repo = sqliteEffects, s = effectsService(repo);
  const id = repo.saveEffect(world, null, fields({ name: "Prone", builtin: "prone" }));
  s.save(world, id, fields({ name: "Knocked down", ...forRounds(1), modifiers: [], builtin: "" }));
  const e = s.effect(world, id)!;
  assert.deepEqual([e.name, e.duration, e.builtin, e.modifiers], ["Knocked down", { n: 1, unit: "rounds" }, "prone", [{ kind: "speed", factor: 0.5 }]]);
  assert.throws(() => s.remove(world, id), NotAllowed);
});

test("a new effect can't claim a built-in's key", () => {
  const s = effectsService(sqliteEffects);
  const id = s.save(world, null, fields({ builtin: "stunned" }));
  assert.equal(s.effect(world, id as EffectId)?.builtin, undefined);
});
