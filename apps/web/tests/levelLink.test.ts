import { test } from "node:test";
import assert from "node:assert/strict";
import { inLog, linkWords, logLine } from "../lib/runWords.ts";

test("F6P7: the old \"Go to …?\" dialog and log", () => {
  assert.deepEqual(linkWords("Cellar"), { title: "Go to Cellar?", stay: "Stay here", go: "Go to Cellar" });
  const e = (how: string) => ({ position: 1, at: "", gameTime: 0, by: null, visibility: "gm", what: { type: "level-link", name: "Wren", how, to: "Cellar" } }) as never;
  assert.deepEqual(["reached", "stayed", "went"].map((h) => inLog(e(h))), [false, false, true], "only \"went to\" is in the log");
  assert.equal(logLine(e("went")), "Wren went to Cellar");
});

test("F6P8: the old acting-as bar and a dragged token's log line", async () => {
  const { actingLine } = await import("../lib/runWords.ts");
  assert.equal(actingLine({ name: "Guard", how: "playing" }), "Playing as Guard");
  assert.equal(actingLine({ name: "Wren", how: "watching" }), "Watching Wren (they're playing: look, don't touch)");
  const moved = (put: boolean) => ({ position: 1, at: "", gameTime: 0, by: null, visibility: "gm", what: { type: "moved", name: "Guard", feet: 5, put } }) as never;
  assert.deepEqual([logLine(moved(true)), logLine(moved(false))], ["Guard was moved", "Guard moved 5 ft"]);
});

test("F6P9: the old \"Place the party\" words and its log line", async () => {
  const { placeLine } = await import("../lib/runWords.ts");
  assert.equal(placeLine({ name: "Wren", player: "Loren" }), "Click inside the green start area to place Wren (Loren).");
  const e = { position: 1, at: "", gameTime: 0, by: null, visibility: "gm", what: { type: "tokens", why: "placed", count: 4, name: "Wren" } } as never;
  assert.equal(logLine(e), "Wren was placed");
});
