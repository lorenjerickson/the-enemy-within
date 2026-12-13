import { test } from "node:test";
import assert from "node:assert/strict";
import { ChangeScript, CreateScript, Kind } from "../src/index.ts";

test("a script with its name, what it does and its source reads; script is a kind", () => {
  assert.ok(CreateScript.safeParse({ fields: { name: "Open the vault", description: "Opens it.", source: "game.doors['vault'].open = true" } }).success);
  assert.ok(ChangeScript.safeParse({ fields: { source: "run('Open the vault')" } }).success);
  assert.ok(Kind.options.includes("script"));
});

test("a blank name or a missing source is refused", () => {
  assert.ok(!CreateScript.safeParse({ fields: { name: " ", description: "", source: "" } }).success);
  assert.ok(!CreateScript.safeParse({ fields: { name: "Open the vault", description: "" } }).success);
});
