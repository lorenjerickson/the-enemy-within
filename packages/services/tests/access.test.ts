import { test } from "node:test";
import assert from "node:assert/strict";
import type { Role, User, UserId } from "@wanderlust/domain";
import { MAX_ADMINS, canAuthor, canGrant, canManageUsers, canPlay, canRevoke, canRun, worldsToAuthor } from "../src/access.ts";

const user = (id: number, ...roles: Role[]): User =>
  ({ id: String(id) as UserId, name: `U${id}`, username: `u${id}`, contact: null, roles, mustChangePassword: false });
const admin = user(1, "admin", "gm"), gm2 = user(2, "gm", "player"), player = user(3, "player"), nobody = user(4);
const w1 = { ownerId: admin.id }, w2 = { ownerId: gm2.id };

test("a GM authors only their own worlds, and sees only those as GM", () => {
  assert.equal(canAuthor(admin, w1), true);
  assert.equal(canAuthor(admin, w2), false);
  assert.equal(canAuthor(gm2, w2), true);
  assert.equal(canAuthor(player, { ownerId: player.id }), false, "not a GM");
  assert.equal(canAuthor(user(5, "admin"), { ownerId: "5" as UserId }), false, "admin doesn't imply GM");
  assert.deepEqual(worldsToAuthor(gm2, [w1, w2]), [w2]);
});

test("a GM runs only their own campaigns, in their own worlds", () => {
  assert.equal(canRun(gm2, { ownerId: gm2.id }, w2), true);
  assert.equal(canRun(gm2, { ownerId: gm2.id }, w1), false, "someone else's world");
  assert.equal(canRun(admin, { ownerId: gm2.id }, w1), false, "someone else's campaign");
});

test("players play where their character is; a GM with the player role too; GM alone doesn't imply player", () => {
  assert.equal(canPlay(player, [{ playerId: player.id }]), true);
  assert.equal(canPlay(gm2, [{ playerId: player.id }, { playerId: gm2.id }]), true);
  assert.equal(canPlay(admin, [{ playerId: admin.id }]), false, "no player role");
  assert.equal(canPlay(player, [{ playerId: null }]), false);
});

test("roles: GMs see users and grant gm and player; only an admin revokes gm, never their own", () => {
  assert.equal(canManageUsers(gm2), true);
  assert.equal(canManageUsers(player), false);
  assert.equal(canGrant(gm2, nobody, "player", 1), true);
  assert.equal(canGrant(gm2, player, "gm", 1), true);
  assert.equal(canGrant(gm2, player, "player", 1), false, "already has it");
  assert.equal(canGrant(player, nobody, "player", 1), false);
  assert.equal(canRevoke(gm2, admin, "gm"), false);
  assert.equal(canRevoke(admin, gm2, "gm"), true);
  assert.equal(canRevoke(admin, admin, "gm"), false, "there's always an admin GM");
  assert.equal(canRevoke(gm2, player, "player"), true);
  assert.equal(canRevoke(admin, gm2, "admin"), false);
});

test("admins: only an admin grants the admin role, up to three admins in all", () => {
  assert.equal(MAX_ADMINS, 3);
  assert.equal(canGrant(admin, gm2, "admin", 1), true);
  assert.equal(canGrant(admin, gm2, "admin", 2), true);
  assert.equal(canGrant(admin, gm2, "admin", 3), false, "three already");
  assert.equal(canGrant(gm2, player, "admin", 1), false, "a GM isn't an admin");
  assert.equal(canGrant(admin, admin, "admin", 1), false, "already has it");
});
