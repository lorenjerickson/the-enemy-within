import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DiagramOutline } from "../components/DiagramOutline.tsx";
import { FULL, outlineOf } from "../lib/outline.ts";

const nodes = (ids: string) => [...ids].map((id) => ({ id, title: id.toUpperCase() }));
const links = (...pairs: string[]) => pairs.map((p) => ({ source: p[0]!, target: p[1]!, label: p.slice(2) || undefined }));
const show = (ids: string, pairs: string[], query = "", folds = new Map<string, boolean>()) =>
  outlineOf(nodes(ids), links(...pairs))(query, folds).rows.map((r) => " ".repeat(r.depth) + r.id + (r.repeats ? "*" : ""));

test("what a node leads to is under it, and a node with two parents is under each", () => {
  assert.deepEqual(show("abcd", ["ab", "ac", "bd", "cd"]), ["a", " b", "  d", " c", "  d"]);
});
test("a loop is shown once around, and starts from its first node when nothing leads into it", () => {
  assert.deepEqual(show("abc", ["ab", "bc", "cb"]), ["a", " b", "  c", "   b*"]);
  assert.deepEqual(show("abc", ["ab", "bc", "ca"]), ["a", " b", "  c", "   a*"]);
  assert.deepEqual(show("cab", ["ab", "ba", "bc"]), ["a", " b", "  a*", "  c"], "what a loop leads to is not a root");
  assert.deepEqual(show("a", ["aa"]), ["a", " a*"]);
});
test("an unconnected node is a line of its own, and a wire to nothing shown is left out", () => {
  assert.deepEqual(show("abz", ["ab", "ax"]), ["a", " b", "z"]);
});
test("two wires to the same node are one line that names both", () => {
  const [, b] = outlineOf(nodes("ab"), links("abpass", "abfail", "abpass"))("", new Map()).rows;
  assert.equal(b!.via, "pass, fail");
});
test("folding hides one occurrence's branch, and a search keeps the way down to a match", () => {
  const diamond = ["ab", "ac", "bd", "cd", "de"];
  assert.deepEqual(show("abcde", diamond, "", new Map([["/a/b", false]])), ["a", " b", " c", "  d", "   e"]);
  assert.deepEqual(show("abcdez", diamond, "d"), ["a", " b", "  d", " c", "  d"]);
  assert.deepEqual(show("ab", ["ab"], "nope"), []);
});
test("a diagram with a great many paths starts folded and a search stays bounded", () => {
  // Twenty diamonds in a row: over a million paths.
  const n = Array.from({ length: 61 }, (_, i) => ({ id: String(i), title: "n" + i })), l = Array.from({ length: 20 }, (_, i) => [[0, 1], [0, 2], [1, 3], [2, 3]].map(([a, b]) => ({ source: String(i * 3 + a!), target: String(i * 3 + b!) }))).flat();
  const outline = outlineOf(n, l);
  assert.deepEqual(outline("", new Map()).rows.map((r) => [r.id, r.open]), [["0", false]]);
  assert.equal(outline("n60", new Map()).rows.length, FULL);
  assert.equal(outline("n60", new Map()).more, true);
});
test("every occurrence of the selected node is marked, and one line takes the keyboard", () => {
  const html = renderToStaticMarkup(createElement(DiagramOutline, { nodes: nodes("abcd"), links: links("ab", "ac", "bd", "cd"), selected: "d", select: () => {} }));
  assert.match(html, /role="tree"/);
  assert.equal(html.match(/aria-selected="true"/g)!.length, 2);
  assert.equal(html.match(/tabindex="0"/gi)!.length, 1);
  assert.equal(html.match(/aria-expanded="true"/g)!.length, 3);
});
