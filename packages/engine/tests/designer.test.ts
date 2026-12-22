import { test } from "node:test";
import assert from "node:assert/strict";
import { turnOfTheCentury } from "../src/system/bundles.ts";
import { attributesOf, copyBundle, domainOf, sampleCharacter, scratchBundle, withAttributes } from "../src/system/designer.ts";
import { validateBundle } from "../src/system/validate.ts";

const tc = turnOfTheCentury as unknown as { system: { id: string; name: string; requiresPlatform: unknown } };

test("V1: a copy is its source under a new id and name, and passes the checks", () => {
  const c = copyBundle(turnOfTheCentury, "s1", "Saltwater") as unknown as typeof tc;
  assert.deepEqual([c.system.id, c.system.name], ["s1", "Saltwater"]);
  assert.deepEqual({ ...c, system: tc.system }, { ...tc, system: tc.system });
  assert.deepEqual(validateBundle(c as never), []);
  assert.equal(tc.system.name, "Turn of the Century", "the source is untouched");
});

test("V1: nothing yet is the platform's concepts only, and passes the checks", () => {
  const s = scratchBundle("s2", "Blank", tc.system.requiresPlatform);
  assert.deepEqual(validateBundle(s as never), []);
  assert.deepEqual([attributesOf(s), domainOf(s).counts], [[], { kinds: 1, events: 0, rules: 0, examples: 0 }]);
});

test("V1: an added attribute is kept and shows on the sample character; one in use can't be removed or renamed", () => {
  const c = copyBundle(turnOfTheCentury, "s1", "Saltwater");
  const added = withAttributes(c, [...attributesOf(c), "Nerve"]);
  assert.ok(added.ok);
  assert.deepEqual(sampleCharacter(added.bundle).attributes.at(-1), { name: "nerve", value: 10 });
  const renamed = withAttributes(added.bundle, attributesOf(added.bundle).map((a) => (a === "nerve" ? "resolve" : a)));
  assert.ok(renamed.ok, "an attribute nothing uses can be renamed");
  const gone = withAttributes(c, attributesOf(c).filter((a) => a !== "might"));
  assert.ok(!gone.ok);
  assert.match(gone.problems[0]!, /^Might is used by the skill athletics.*can't be removed or renamed yet\.$/);
  assert.deepEqual((withAttributes(c, [...attributesOf(c), "agility"]) as { problems: string[] }).problems, ["Agility is there twice."]);
  assert.deepEqual((withAttributes(c, [...attributesOf(c), " "]) as { problems: string[] }).problems, ["An attribute needs a name."]);
});

test("V1: the domain model lists kinds with their data and events, platform ones marked", () => {
  const d = domainOf(turnOfTheCentury);
  const ch = d.kinds.find((k) => k.id === "character")!;
  assert.ok(ch.platform);
  assert.ok(ch.fields.some((f) => f.name === "attributes"));
  assert.ok(d.platformEvents.some((e) => e.name === "TokenMoved"));
  assert.equal(d.counts.rules, 54);
});
