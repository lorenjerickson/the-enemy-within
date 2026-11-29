import { test } from "node:test";
import assert from "node:assert/strict";
import { User } from "../src/index.ts";

test("a user: the GM or a player, with booleans for flags", () => {
  const u = User.parse({ id: 3, name: "Mira", username: "Mira", contact: null, role: "player", mustChangePassword: true });
  assert.equal(u.mustChangePassword, true);
  assert.throws(() => User.parse({ ...u, role: "admin" }));
  assert.throws(() => User.parse({ ...u, mustChangePassword: 1 }));
});
