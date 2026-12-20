// SYS2: a character's health from the bundle: its specs for each change, and the health roll against today's dice.
import { test } from "node:test";
import assert from "node:assert/strict";
import { rollEach, totalOf, withSeed } from "../src/dice.ts";
import { changeHealth } from "../src/health.ts";
import { turnOfTheCentury as bundle } from "../src/system/bundles.ts";
import { loadSystem } from "../src/system/interpreter.ts";

const being = (health: { max: number; current: number; temporary: number }) => ({ name: "Ada", attributes: {}, statuses: [], mods: [], items: [], concentratingOn: [], health });
const sys = loadSystem(bundle, { modifiers: () => [], worn: () => [], sees: () => true });
type Spec = { name: string; health?: boolean; given: { health: { max: number; current: number; temporary: number } }[]; when: { event: string; with: Record<string, unknown> }; then: { event: string; with?: Record<string, unknown> }[] };

test("the bundle's health specs pass", () => {
  const specs = (bundle as unknown as { specs: Spec[] }).specs.filter((s) => s.health);
  assert.equal(specs.length, 5);
  for (const s of specs) {
    const ada = being(s.given[0].health);
    const { events } = sys.handle({ type: s.when.event, ...s.when.with, target: ada });
    for (const want of s.then) {
      const got = events.find((e) => e.type === want.event);
      assert.ok(got, `${s.name}: ${want.event}`);
      for (const [k, v] of Object.entries(want.with ?? {})) assert.equal(got![k], v, `${s.name}: ${k}`);
    }
    if (!s.then.some((t) => t.event === "Downed")) assert.ok(!events.some((e) => e.type === "Downed"), `${s.name}: not down`);
  }
});

test("1,000 random health changes match today's changeHealth", () => {
  withSeed(7, () => {
    for (let i = 0; i < 1000; i++) {
      const max = 1 + Math.floor(Math.random() * 40), h = { max, current: Math.floor(Math.random() * (max + 1)), temporary: Math.floor(Math.random() * 10) };
      const how = (["damage", "heal", "temporary", "restore"] as const)[i % 4], amount = Math.floor(Math.random() * 30);
      const want = changeHealth({ dice: "", rolls: [], plus: 0, ...h }, how, amount);
      const event = { damage: "DamageDealt", heal: "HealingGiven", temporary: "TemporaryHealthGiven", restore: "HealthRestored" }[how];
      const got = sys.handle({ type: event, target: being(h), amount, damageType: null }).events.find((e) => e.type === "HealthChanged")!;
      assert.deepEqual({ current: got.current, temporary: got.temporary }, want, `${how} ${amount} on ${JSON.stringify(h)}`);
    }
  });
});

test("the health roll type matches today's rollEach and totalOf", () => {
  for (const f of ["1d8", "3d8+2", "2d6 - 5", "1d4-3", "10"]) {
    for (let seed = 1; seed <= 50; seed++) {
      const want = withSeed(seed, () => rollEach(f)), got = withSeed(seed, () => sys.rollType("health", f));
      assert.deepEqual(got, want, `${f} seed ${seed}`);
      assert.equal(sys.rollType("health", f, want.dice.map((d) => d.value)).total, totalOf(f, want.dice.map((d) => d.value)));
    }
  }
});
