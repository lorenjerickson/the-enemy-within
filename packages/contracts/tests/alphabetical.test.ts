import assert from "node:assert/strict";
import test from "node:test";
import { alphabetical, byName } from "../src/index.ts";

test("a list shown by name is in alphabetical order, whatever the case, and what it's made from stays as it was", () => {
  const from = [{ name: "wolf" }, { name: "Bear" }, { name: "Élan" }, { name: "ant" }];
  assert.deepEqual(byName(from).map((x) => x.name), ["ant", "Bear", "Élan", "wolf"]);
  assert.deepEqual(from.map((x) => x.name), ["wolf", "Bear", "Élan", "ant"]);
  assert.deepEqual(alphabetical(["b", "a"], (k) => ({ a: "Zebra", b: "Ape" })[k]!), ["b", "a"], "by what's shown, not by its key");
});
