import { beforeEach, test } from "node:test";
import { db } from "@/lib/db/connection";
import assert from "node:assert/strict";
import { NotAllowed, usersService } from "@tew/services/users";
import { sqliteUsers } from "@/lib/db/usersRepository";

// Each test starts before the first start: no users yet.
beforeEach(() => db.exec("DELETE FROM logins; DELETE FROM session_presence; DELETE FROM user_roles; DELETE FROM users;"));


test("first start makes the admin GM, once", () => {
  const s = usersService(sqliteUsers);
  assert.equal(s.isSetUp(), false);
  const admin = s.setUpAdmin({ name: "Loren", username: "loren", contact: null }, "pw");
  assert.deepEqual(admin.roles, ["admin", "gm"]);
  assert.equal(admin.mustChangePassword, false);
  assert.equal(s.isSetUp(), true);
  assert.throws(() => s.setUpAdmin({ name: "Again", username: "again", contact: null }, "pw"), NotAllowed);
});

test("signing in gives a login until signed out; a wrong password gives nothing", () => {
  const s = usersService(sqliteUsers);
  const admin = s.setUpAdmin({ name: "Loren", username: "loren", contact: null }, "pw");
  assert.equal(s.signIn("loren", "nope"), undefined);
  const { user, token } = s.signIn("loren", "pw")!;
  assert.deepEqual(user, admin);
  assert.deepEqual(s.signedIn(token), admin);
  s.signOut(token);
  assert.equal(s.signedIn(token), undefined);
});

test("a GM invites a player (signing in with their name, password to change); players can't manage users", () => {
  const s = usersService(sqliteUsers);
  const admin = s.setUpAdmin({ name: "Loren", username: "loren", contact: null }, "pw");
  const ada = s.invite(admin, { name: "Ada", contact: "ada@example.com" }, "temp");
  assert.deepEqual([ada.username, ada.roles, ada.mustChangePassword], ["Ada", ["player"], true]);
  s.changePassword(ada.id, "mine");
  assert.equal(s.signIn("Ada", "mine")!.user.mustChangePassword, false);
  assert.throws(() => s.users(ada), NotAllowed);
  assert.throws(() => s.invite(ada, { name: "Bo", contact: "" }, "x"), NotAllowed);
  assert.throws(() => s.deleteUser(ada, admin.id), NotAllowed);
  s.updateUser(admin, ada.id, { name: "Ada L", contact: "" });
  assert.deepEqual(s.users(admin).map((u) => u.name), ["Ada L", "Loren"]);
  s.deleteUser(admin, ada.id);
  assert.deepEqual(s.users(admin).map((u) => u.name), ["Loren"]);
});

test("players: the users with the player role (not the admin GM), by name", () => {
  const s = usersService(sqliteUsers);
  const admin = s.setUpAdmin({ name: "Loren", username: "loren", contact: null }, "pw");
  s.invite(admin, { name: "Zed", contact: "" }, "t");
  s.invite(admin, { name: "Ada", contact: "" }, "t");
  assert.deepEqual(s.players().map((u) => u.name), ["Ada", "Zed"]);
});
