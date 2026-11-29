import { test } from "node:test";
import assert from "node:assert/strict";
import { usersContract } from "@tew/services/contracts/users";
import { sqliteUsers } from "@/lib/db/usersRepository";

usersContract("SQLite users", () => sqliteUsers);

test("SQLite users: role sets other than admin GM or player wait for the roles table (Phase 5b)", () => {
  assert.throws(() => sqliteUsers.create({ name: "Second GM", username: "gm2", contact: null, roles: ["gm"] }, "pw"));
  assert.throws(() => sqliteUsers.create({ name: "Playing GM", username: "gm3", contact: null, roles: ["gm", "player"] }, "pw"));
});
