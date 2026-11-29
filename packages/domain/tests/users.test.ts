import { test } from "node:test";
import assert from "node:assert/strict";
import { User } from "../src/index.ts";

test("a user: a player, a GM, or the admin GM, with booleans for flags", () => {
  const u = User.parse({ id: 3, name: "Mira", username: "Mira", contact: null, gm: false, admin: false, mustChangePassword: true });
  assert.equal(u.mustChangePassword, true);
  assert.throws(() => User.parse({ ...u, gm: "yes" }));
  assert.throws(() => User.parse({ ...u, mustChangePassword: 1 }));
});
