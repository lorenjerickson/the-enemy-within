import { test } from "node:test";
import assert from "node:assert/strict";
import { checkScript, runsOf, scriptLine } from "../src/scriptLanguage.ts";

test("a script in the game's language parses; a broken one says which line", () => {
  assert.equal(checkScript("game.doors['vault'].open = true\nrun('Sound the alarm')"), null);
  assert.equal(checkScript("IF player.health < 5 THEN\n  run('Heal')\nELSE\n  player.health -= 1"), null);
  assert.match(checkScript("x = 1\nIF player.health < 5\n  run('Heal')")!, /^Line 2: expected THEN/);
  assert.match(checkScript("x = (1 + 2")!, /^Line 1: /);
});

test("the scripts it runs, once each, in order; its line marks those not in the library", () => {
  assert.deepEqual(runsOf("run('Open the vault')\nrun(\"Sound the alarm\")\nrun('Open the vault')"), ["Open the vault", "Sound the alarm"]);
  assert.deepEqual(runsOf("game.x = 1"), []);
  assert.equal(scriptLine(["Open the vault", "Sound the alarm"], ["sound the alarm"]), "Runs: Open the vault, Sound the alarm (not in the library).");
  assert.equal(scriptLine([], []), "Runs no other script.");
});
