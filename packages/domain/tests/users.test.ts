import { test } from "node:test";
import assert from "node:assert/strict";
import { User } from "../src/index.ts";

test("a user: any set of roles, each once; booleans for flags", () => {
  const u = User.parse({ id: 3, name: "Mira", username: "Mira", contact: null, roles: ["player", "gm"], mustChangePassword: true });
  assert.deepEqual(u.roles, ["player", "gm"]);
  assert.equal(User.parse({ ...u, roles: [] }).roles.length, 0, "no roles yet: can sign in, can't do anything");
  assert.throws(() => User.parse({ ...u, roles: ["player", "player"] }));
  assert.throws(() => User.parse({ ...u, roles: ["superuser"] }));
  assert.throws(() => User.parse({ ...u, mustChangePassword: 1 }));
});
