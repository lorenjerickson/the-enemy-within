import assert from "node:assert/strict";
import test from "node:test";
import type { Declarable, Diagram } from "@wanderlust/contracts";
import { askWords, nextAsk, typedValue } from "../lib/declare";
import { standAs } from "../lib/diagram";

const ask = (name: string, more: Partial<Declarable["asks"][number]> = {}) => ({ name, label: name, token: false, spot: false, options: [], type: null, ...more });

test("what's asked for next, and how it's given", () => {
  const can: Declarable = { event: "e", words: "A song", problem: null, asks: [ask("to", { token: true, spot: true }), ask("tone", { options: [{ id: "low", name: "Low" }] }), ask("verses", { type: "int" })] };
  assert.equal(nextAsk(can, { event: "e", given: {} })?.name, "to");
  assert.equal(nextAsk(can, { event: "e", given: { to: { spot: { x: 0, y: 0 } } } })?.name, "tone");
  assert.equal(nextAsk(can, { event: "e", given: { to: { token: "a" }, tone: { option: "low" }, verses: 0 } }), undefined, "0 is given");
  assert.deepEqual(can.asks.map(askWords), ["to: click someone or a spot on the map.", "tone: choose one below.", "verses: type a number."]);
  assert.equal(askWords(ask("on", { token: true, options: [{ id: "1", name: "Lamp" }] })), "on: click someone, or choose one below.");
  assert.deepEqual(["3", "-2", "1.5", ".5", "1.5.2", ""].map((t) => typedValue(can.asks[2]!, t)), [3, -2, 1.5, 0.5, undefined, undefined]);
  assert.deepEqual(["Home ", " "].map((t) => typedValue(ask("title", { type: "text" }), t)), ["Home", undefined]);
});

test("a token is one entity: choosing it for another takes it from the first", () => {
  const card = (id: string, stands?: "characters" | "all") => ({ id, name: id, kind: "entity" as const, position: { x: 0, y: 0 }, rows: [], ...(stands ? { stands } : {}) });
  const doc: Diagram = { version: 1, cards: [card("a", "characters"), card("b", "all"), card("c")], wires: [] };
  standAs(doc, doc.cards[2]!, "characters");
  assert.deepEqual(doc.cards.map((c) => c.stands), [undefined, "all", "characters"]);
  standAs(doc, doc.cards[2]!, undefined);
  assert.deepEqual(doc.cards.map((c) => c.stands), [undefined, "all", undefined]);
});
