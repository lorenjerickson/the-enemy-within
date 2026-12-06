import { test } from "node:test";
import assert from "node:assert/strict";
import { db } from "@/lib/db/connection";
import { removeEffectDef } from "@/lib/db/effects";
import { listEffectDefs, seedCatalogEffects } from "@/lib/db/effectCatalog";
import { SEEDED_EFFECTS } from "@/lib/seedEffects";

const byName = (name: string) => listEffectDefs({ worldId: 1 }).find((e) => e.name === name);

test("every seeded effect is in the catalog at start-up, with its rules and lifecycle", () => {
  for (const s of SEEDED_EFFECTS) {
    const e = byName(s.name);
    assert.ok(e, `${s.name} missing`);
    assert.ok(e.modifiers.length >= s.rules.length, `${s.name} lost rules`);
  }
  assert.equal(byName("Miasmic")!.duration, "permanent"); // was "always" (E6-2b)
  assert.equal(byName("Reinforced")!.duration, "permanent"); // was "equipped"
  const fever = byName("Feverish")!;
  assert.deepEqual([fever.duration, fever.saveAttr, fever.reapply], [{ n: 10, unit: "rounds" }, "fortitude", "ignore"]);
  const cut = byName("Lacerated")!;
  assert.deepEqual([cut.saveDc, cut.saveAction, cut.reapply, cut.stackLimit], [10, true, "stack", 3]);
  assert.equal(byName("Warded")!.concentration, true);
  assert.equal(byName("Vigilant")!.endsOnTrigger, true);
});

test("rules that name other effects point at them", () => {
  const aura = byName("Miasmic")!.modifiers.find((m) => m.kind === "aura");
  assert.equal(aura && "effect" in aura && aura.effect, byName("Sickly")!.id); // a built-in piece, added for it in a new campaign
  const vigil = byName("Vigilant")!.modifiers.find((m) => m.kind === "trigger");
  assert.equal(vigil && "effect" in vigil && vigil.effect, byName("Hampered")!.id);
  const frenzy = byName("Frenzied")!.modifiers.find((m) => m.kind === "trigger");
  const made = listEffectDefs({ worldId: 1 }).find((e) => frenzy && "effect" in frenzy && e.id === frenzy.effect);
  assert.equal(made?.name, "+1 damage");
  assert.deepEqual([made!.reapply, made!.stackLimit], ["stack", 3]);
});

test("seeding again adds nothing, and a deleted one stays deleted", () => {
  const count = () => db.prepare<[], { n: number }>("SELECT COUNT(*) AS n FROM effects").get()!.n;
  const before = count();
  seedCatalogEffects();
  assert.equal(count(), before);
  removeEffectDef(byName("Lucky")!.id);
  seedCatalogEffects();
  assert.equal(byName("Lucky"), undefined);
});
