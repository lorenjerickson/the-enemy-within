// F6c1: rolls asked of a creature, from the bundle: its specs (a player's character waits; anyone else rolls at once),
// and two sources asking the same save stay two rolls.
import { test } from "node:test";
import assert from "node:assert/strict";
import { turnOfTheCentury as bundle } from "../src/system/bundles.ts";
import { loadSystem } from "../src/system/interpreter.ts";

type Spec = { name: string; rolls?: boolean; given: { character: string; played: boolean }[]; when: { event: string; with: Record<string, unknown> }; then: { event: string; with?: Record<string, unknown> }[]; not?: string[] };
const being = (name: string, played: boolean) => ({ name, played, attributes: { dex: 14 }, statuses: [], mods: [], items: [], concentratingOn: [], health: { max: 10, current: 10, temporary: 0 } });
const sys = loadSystem(bundle, { modifiers: () => [], worn: () => [], sees: () => true, played: (c) => !!(c as { played?: boolean }).played });

test("the bundle's roll specs pass", () => {
  const specs = (bundle as unknown as { specs: Spec[] }).specs.filter((s) => s.rolls);
  assert.equal(specs.length, 3);
  for (const s of specs) {
    const who = being(s.given[0]!.character, s.given[0]!.played);
    const { events } = sys.handle({ type: s.when.event, ...s.when.with, subject: who });
    for (const want of s.then) {
      const got = events.find((e) => e.type === want.event);
      assert.ok(got, `${s.name}: ${want.event} in ${events.map((e) => e.type)}`);
      for (const [k, v] of Object.entries(want.with ?? {})) assert.equal(got![k], v, `${s.name}: ${k}`);
    }
    for (const no of s.not ?? []) assert.ok(!events.some((e) => e.type === no), `${s.name}: no ${no}`);
  }
});

test("two sources asking the same save are two requests", () => {
  const wren = being("Wren", true);
  const ask = (source: string) => sys.handle({ type: "SaveAsked", subject: wren, attribute: "dex", dc: 12, purpose: "", source, blind: false }).events.filter((e) => e.type === "SaveRequested");
  const both = [...ask("hazard:spikes"), ...ask("hazard:darts")];
  assert.deepEqual(both.map((e) => [e.attribute, e.source]), [["dex", "hazard:spikes"], ["dex", "hazard:darts"]]);
});

test("the GM's creature's check is rolled by the server at once, two dice for the d20 test", () => {
  const rolled = sys.handle({ type: "CheckAsked", subject: being("Guard", false), skill: "skill:perception", purpose: "", source: "adhoc:x", blind: false }).events.find((e) => e.type === "CheckRolled")!;
  assert.equal((rolled.faces as number[]).length, 2);
  assert.ok((rolled.faces as number[]).every((f) => f >= 1 && f <= 20));
});
