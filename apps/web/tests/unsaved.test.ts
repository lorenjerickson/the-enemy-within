import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import type { Diagram } from "@wanderlust/contracts";
import { entity } from "../lib/diagram.ts";
import { find, forget, forgetOwn, keep, open, thisTab } from "../lib/unsaved.ts";

/** A browser's storage; a full one refuses what's put in it. */
function store(full = false) {
  const m = new Map<string, string>();
  return { get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null, removeItem: (k: string) => void m.delete(k),
    setItem: (k: string, v: string) => { if (full) throw new Error("full"); m.set(k, v); } };
}
const g = globalThis as unknown as { localStorage: unknown; sessionStorage: unknown };
const newTab = () => { g.sessionStorage = store(); };
const drawn = (...names: string[]) => ({ version: 1, cards: names.map((n, i) => ({ ...entity(n, i * 400, 0), id: n })), wires: [] }) as unknown as Diagram;
const names = (d: Diagram) => d.cards.map((c) => c.name).join();
const saved = drawn("Harbor");
beforeEach(() => { Object.defineProperty(g, "localStorage", { value: store(), writable: true, configurable: true }); Object.defineProperty(g, "sessionStorage", { value: store(), writable: true, configurable: true }); });

test("a page that goes away and comes back in the same tab has its unsaved edits, and nothing once they're saved", () => {
  keep("s", thisTab(), 3, drawn("Harbor", "Ship"));
  const again = open("s", 3, saved);
  assert.deepEqual([names(again.doc), again.found?.back, again.tab], ["Harbor,Ship", true, thisTab()]);
  assert.equal(open("other", 3, saved).found, undefined, "another system has none of them");
  forgetOwn("s", thisTab());
  assert.deepEqual([names(open("s", 3, saved).doc), open("s", 3, saved).found], ["Harbor", undefined]);
});

test("the system was saved since: what's saved is shown, and the edits wait, whatever this tab does next", () => {
  keep("s", thisTab(), 3, drawn("Harbor", "Ship"));
  const now = drawn("Harbor", "Crane"), again = open("s", 4, now);
  assert.deepEqual([names(again.doc), again.found?.back, names(again.found!.kept.doc)], ["Harbor,Crane", false, "Harbor,Ship"]);
  forgetOwn("s", again.tab); keep("s", again.tab, 4, drawn("Harbor", "Crane", "Dock"));
  assert.equal(names(open("s", 4, now).doc), "Harbor,Crane,Dock", "this tab's own come first");
  forgetOwn("s", again.tab);
  assert.equal(names(open("s", 4, now).found!.kept.doc), "Harbor,Ship", "and the older ones are still there");
  forget(open("s", 4, now).found!.kept.key);
  assert.equal(open("s", 4, now).found, undefined);
});

test("two tabs keep their own; a new tab gets the latest of them", () => {
  const one = thisTab(), first = g.sessionStorage; keep("s", one, 3, drawn("Harbor", "Ship"), 1000);
  newTab(); const two = thisTab(); keep("s", two, 3, drawn("Harbor", "Dock"), 2000);
  assert.notEqual(one, two);
  assert.equal(names(open("s", 3, saved).doc), "Harbor,Dock");
  g.sessionStorage = first; assert.equal(names(open("s", 3, saved).doc), "Harbor,Ship");
  newTab(); assert.equal(names(open("s", 3, saved).doc), "Harbor,Dock");
});

test("what was saved after all, what can't be read and a full or missing storage bring nothing back", () => {
  keep("s", thisTab(), 3, saved);
  assert.equal(find("s", thisTab(), 4, saved), undefined);
  (g.localStorage as Storage).setItem("wanderlust:studio:unsaved:v1:s:x", "{half");
  (g.localStorage as Storage).setItem("wanderlust:studio:unsaved:v1:s:y", JSON.stringify({ revision: 3, at: 1, doc: {} }));
  assert.equal(open("s", 3, saved).found, undefined);
  g.localStorage = store(true); assert.equal(keep("s", "t", 3, saved), false);
  g.localStorage = undefined; g.sessionStorage = undefined;
  assert.equal(keep("s", thisTab(), 3, saved), false); assert.equal(names(open("s", 3, saved).doc), "Harbor");
});
