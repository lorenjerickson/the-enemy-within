import { test } from "node:test";
import assert from "node:assert/strict";
import type { User, UserId } from "@tew/domain";
import { canAuthor, canGrantGm, canManageUsers, canPlay, canRevokeGm, canRun, worldsToAuthor } from "../src/access.ts";

const user = (id: number, gm = false, admin = false): User =>
  ({ id: id as UserId, name: `U${id}`, username: `u${id}`, contact: null, gm, admin, mustChangePassword: false });
const admin = user(1, true, true), gm2 = user(2, true), player = user(3);
const w1 = { ownerId: admin.id }, w2 = { ownerId: gm2.id };

test("a GM authors only their own worlds, and sees only those as GM", () => {
  assert.equal(canAuthor(admin, w1), true);
  assert.equal(canAuthor(admin, w2), false);
  assert.equal(canAuthor(gm2, w2), true);
  assert.equal(canAuthor(player, { ownerId: player.id }), false, "not a GM");
  assert.deepEqual(worldsToAuthor(gm2, [w1, w2]), [w2]);
});

test("a GM runs only their own campaigns, in their own worlds", () => {
  assert.equal(canRun(gm2, { ownerId: gm2.id }, w2), true);
  assert.equal(canRun(gm2, { ownerId: gm2.id }, w1), false, "someone else's world");
  assert.equal(canRun(admin, { ownerId: gm2.id }, w1), false, "someone else's campaign");
});

test("anyone plays where their character is, a GM too (in someone else's campaign)", () => {
  assert.equal(canPlay(player, [{ playerId: player.id }]), true);
  assert.equal(canPlay(gm2, [{ playerId: player.id }, { playerId: gm2.id }]), true);
  assert.equal(canPlay(player, [{ playerId: null }]), false);
});

test("users: every GM sees and creates them and grants the GM role; only the admin revokes it", () => {
  assert.equal(canManageUsers(gm2), true);
  assert.equal(canManageUsers(player), false);
  assert.equal(canGrantGm(gm2, player), true);
  assert.equal(canGrantGm(player, gm2), false);
  assert.equal(canRevokeGm(gm2, admin), false);
  assert.equal(canRevokeGm(admin, gm2), true);
  assert.equal(canRevokeGm(admin, admin), false, "there's always an admin GM");
  assert.equal(canRevokeGm(admin, player), false, "not a GM");
});
