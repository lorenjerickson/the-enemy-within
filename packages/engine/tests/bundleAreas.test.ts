// F6c3: a hazard catching someone, from the bundle: its save (waiting for a player, finished when their roll comes in),
// its damage halved or avoided on a made save, or all of it; and the spend step.
import { test } from "node:test";
import assert from "node:assert/strict";
import { turnOfTheCentury as bundle } from "../src/system/bundles.ts";
import { loadSystem } from "../src/system/interpreter.ts";

type Spec = { name: string; area?: boolean; given: { played: boolean; rolled?: number; health: { max: number; current: number; temporary: number } }[]; area_: Record<string, unknown>;
  when: { event: string; with: Record<string, unknown> }; then: { event: string; with?: Record<string, unknown> }[]; not?: string[] };
const being = (played: boolean, health: Spec["given"][0]["health"]) => ({ name: "Wren", played, attributes: { agility: 10 }, statuses: [], mods: [], items: [], concentratingOn: [], health });

test("the bundle's hazard specs pass", () => {
  const specs = (bundle as unknown as { specs: Spec[] }).specs.filter((s) => s.area);
  assert.equal(specs.length, 6);
  for (const s of specs) {
    const g = s.given[0]!;
    const sys = loadSystem(bundle, { modifiers: () => [], worn: () => [], sees: () => true, played: (c) => !!(c as { played?: boolean }).played, rolled: () => g.rolled, alive: () => true });
    const { events } = sys.handle({ type: s.when.event, ...s.when.with, subject: being(g.played, g.health), area: s.area_ });
    for (const want of s.then) {
      const got = events.find((e) => e.type === want.event);
      assert.ok(got, `${s.name}: ${want.event} in ${events.map((e) => e.type)}`);
      for (const [k, v] of Object.entries(want.with ?? {})) assert.equal(got![k], v, `${s.name}: ${k}`);
    }
    for (const no of s.not ?? []) assert.ok(!events.some((e) => e.type === no), `${s.name}: no ${no}`);
  }
});

test("the spend step: a dodge spends the reaction", () => {
  const spent: string[] = [];
  const sys = loadSystem(bundle, { modifiers: () => [], worn: () => [], sees: () => true, unspent: () => true, spend: (_c: unknown, what: string) => void spent.push(what) });
  sys.handle({ type: "DodgeDeclared", subject: { ...being(false, { max: 10, current: 10, temporary: 0 }), attributes: { agility: 20 } }, faces: [19, 19] });
  assert.deepEqual(spent, ["reaction"]);
});
