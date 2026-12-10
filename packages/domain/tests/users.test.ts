import { test } from "node:test";
import assert from "node:assert/strict";
import { u } from "./u.ts";
import { User } from "../src/index.ts";

test("a user: any set of roles, each once; booleans for flags", () => {
  const mira = User.parse({ id: u(3), name: "Mira", username: "Mira", contact: null, roles: ["player", "gm"], mustChangePassword: true });
  assert.deepEqual(mira.roles, ["player", "gm"]);
  assert.equal(User.parse({ ...mira, roles: [] }).roles.length, 0, "no roles yet: can sign in, can't do anything");
  assert.throws(() => User.parse({ ...mira, roles: ["player", "player"] }));
  assert.throws(() => User.parse({ ...mira, roles: ["superuser"] }));
  assert.throws(() => User.parse({ ...mira, mustChangePassword: 1 }));
});
