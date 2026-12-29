import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Diagram } from "@wanderlust/contracts";
import { PiecePicker } from "../components/PiecePicker.tsx";
import type { Graph } from "../lib/condition-graph.ts";
import { asksOf, grouped, isOpen, pieceCard, syncTiles, syncUses, usersOf, type Piece } from "../lib/piece-flow.ts";

const input = (id: string, name: string, canvas = "Creature") => ({ id, name, type: canvas.toLowerCase(), canvas });
const piece = (name: string, ...inputs: ReturnType<typeof input>[]) => ({ id: "canMove", name, inputs, usedBy: [], examples: [], rows: [], graph: null }) as unknown as Piece;

test("a list has one entry for each kind, and each of them by its own name once it's looked for", () => {
  const groups: [string, { label: string }[]][] = [["Conditions", [{ label: "Can move" }]], ["Steps", [{ label: "Only if" }]]];
  assert.deepEqual(grouped(groups, "").map(([g, l]) => [g, l.map((x) => x.label)]), [["Reuse or create", ["Condition", "Filter", "Formula"]], ["Steps", ["Only if"]]]);
  assert.deepEqual(grouped(groups.slice(0, 1), "can move").map(([g]) => g), ["Conditions"]);
  assert.equal(asksOf("asks:filter")!.asks, "filter");
});

test("the popup offers a new one first, then those there are", () => {
  const html = renderToStaticMarkup(createElement(PiecePicker, { kind: "condition", at: { x: 5, y: 5 }, defined: [{ key: "a", label: "Can move", hint: "creature → result" }], pick: () => {}, create: () => {}, close: () => {} }));
  assert.match(html, /Create new condition.*Can move.*creature → result/s);
  assert.match(html, /aria-selected="true"[^>]*>＋ Create new condition/);
});

test("one that's open already isn't opened over itself; any number of new ones can be", () => {
  const levels = [{ key: 1, kind: "condition" as const, id: "canMove" }, { key: 2, kind: "condition" as const, id: "" }];
  assert.deepEqual([isOpen(levels, "condition", "canMove"), isOpen(levels, "filter", "canMove"), isOpen(levels, "condition", "")], [true, false, false]);
});

test("a tile follows its inputs: a wire that still fits stays, one that doesn't goes, and the rule's own unsaved edits are untouched", () => {
  const before = piece("Can move", input("who", "who"), input("by", "by", "Number")), tile = { ...pieceCard("condition", before, 40, 50), id: "t" }, [who, by, result, no] = tile.rows;
  const wire = (id: string, a: string, ah: string, b: string, bh: string) => ({ id, source: a, sourceHandle: ah, target: b, targetHandle: bh });
  const doc = { version: 1, cards: [tile, { ...tile, id: "other", condition: "else", name: "Being edited" }], wires: [wire("1", "on", "x", "t", who!.id), wire("2", "on", "y", "t", by!.id), wire("3", "t", result!.id, "p", "when"), wire("4", "t", no!.id, "q", "when")] } as unknown as Diagram;
  assert.equal(syncTiles(doc, "condition", before.inputs, before), doc, "nothing changed");
  const now = syncTiles(doc, "condition", before.inputs, piece("Can walk", input("far", "far", "Number"), input("who", "walker")));
  assert.deepEqual(now.cards[0]!.rows.map((r) => [r.name, r.type]), [["far", "Number"], ["walker", "Creature"], ["result", "Boolean"], ["false", "Boolean"]]);
  assert.deepEqual([now.cards[0]!.name, now.cards[0]!.position, now.wires.map((w) => w.id)], ["Can walk", { x: 40, y: 50 }, ["1", "3", "4"]], "true stays on true and false on false");
  const none = piece("Can move", ...before.inputs), first = { ...doc, cards: [{ ...tile, rows: tile.rows.slice(0, 3) }], wires: doc.wires.slice(0, 3) } as typeof doc;
  const got = syncTiles(first, "condition", before.inputs, none);
  assert.deepEqual([got.cards[0]!.rows.map((r) => r.name), new Set(got.cards[0]!.rows.map((r) => r.id)).size, got.wires.map((w) => w.sourceHandle)], [["who", "by", "result", "false"], 4, ["x", "y", result!.id]], "one drawn before gets it, with a port of its own");
  assert.equal(now.cards[1], doc.cards[1]);
});

test("inside another drawing, each input keeps what's connected to it", () => {
  const g = { nodes: [{ id: "c", kind: "call", fn: "canMove", x: 0, y: 0, in: [{ from: "a" }, { from: "b" }] }] } as unknown as Graph;
  const before = piece("Can move", input("who", "who"), input("by", "by"));
  assert.equal(syncUses(g, before.inputs, before), g);
  assert.deepEqual(syncUses(g, before.inputs, piece("Can move", input("new", "new"), input("by", "by"))).nodes[0]!.in, [{ open: true }, { from: "b" }]);
});

test("what uses it names the rule, not the diagram", () => {
  const p = { ...piece("Can move"), usedBy: ["the saved diagram", "the condition Other"] } as Piece;
  assert.deepEqual(usersOf({ version: 1, cards: [], wires: [] } as unknown as Diagram, "condition", p), ["the saved diagram", "the condition Other"]);
  const loose = { version: 1, cards: [{ ...pieceCard("condition", p, 0, 0), id: "t" }], wires: [] } as unknown as Diagram;
  assert.deepEqual(usersOf(loose, "condition", p), ["the condition Other", "a block that isn’t connected to a rule yet"]);
});
