import { test } from "node:test";
import assert from "node:assert/strict";
import { inLog, linkWords, logLine } from "../lib/runWords.ts";

test("F6P7: the old \"Go to …?\" dialog and log", () => {
  assert.deepEqual(linkWords("Cellar"), { title: "Go to Cellar?", stay: "Stay here", go: "Go to Cellar" });
  const e = (how: string) => ({ position: 1, at: "", gameTime: 0, by: null, visibility: "gm", what: { type: "level-link", name: "Wren", how, to: "Cellar" } }) as never;
  assert.deepEqual(["reached", "stayed", "went"].map((h) => inLog(e(h))), [false, false, true], "only \"went to\" is in the log");
  assert.equal(logLine(e("went")), "Wren went to Cellar");
});
