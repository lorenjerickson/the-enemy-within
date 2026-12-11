import { test } from "node:test";
import assert from "node:assert/strict";
import type { AccountRole, UserId } from "@wanderlust/domain";
import type { Account } from "../src/accounts.ts";
import { actingAsRefusal, actingRefusal, authoringRefusal, grantRefusal, revokeRefusal, suggestSecondAdmin, type Standing } from "../src/access.ts";

const acct = (id: string, ...roles: AccountRole[]): Account => ({ id: id as UserId, email: `${id}@example.test`, name: null, roles, auth0Subject: null, removedAt: null });
const admin = acct("a", "admin", "gm"), gm = acct("g", "gm"), player = acct("p", "player"), other = acct("o", "admin");
const reason = (r: { reason: string } | undefined) => r?.reason;

test("roles: a GM grants gm, player and spectator; only an admin grants admin (A4)", () => {
  for (const role of ["gm", "player", "spectator"] as const) assert.equal(grantRefusal(gm, player, role), undefined);
  assert.equal(reason(grantRefusal(gm, player, "admin")), "admin-only");
  assert.equal(grantRefusal(admin, player, "admin"), undefined, "no upper limit on admins (M4)");
  assert.equal(reason(grantRefusal(player, player, "gm")), "gm-only");
  assert.equal(reason(grantRefusal(admin, { ...player, removedAt: new Date() }, "gm")), "removed");
  assert.equal(reason(grantRefusal({ ...gm, removedAt: new Date() }, player, "player")), "gm-only", "a removed account holds no roles");
});

test("roles: only an admin takes gm, never their own; admins take admin, never the last (A4)", () => {
  assert.equal(reason(revokeRefusal(gm, admin, "gm", 1)), "admin-only");
  assert.equal(reason(revokeRefusal(admin, admin, "gm", 2)), "own-gm");
  assert.equal(revokeRefusal(admin, gm, "gm", 1), undefined);
  assert.equal(reason(revokeRefusal(admin, admin, "admin", 1)), "last-admin");
  assert.equal(revokeRefusal(admin, admin, "admin", 2), undefined, "with a second admin, an admin can step down");
  assert.equal(revokeRefusal(admin, other, "admin", 2), undefined);
  assert.equal(reason(revokeRefusal(gm, other, "admin", 2)), "admin-only");
  assert.equal(revokeRefusal(gm, player, "player", 1), undefined);
  assert.equal(suggestSecondAdmin(1), true);
  assert.equal(suggestSecondAdmin(2), false);
});

test("standing: GM of their own world only; player through a character; spectator when admitted; admin outside worlds (M4)", () => {
  const at = (account: Account, s: Partial<Standing> = {}): Standing =>
    ({ account, level: "run", worldGm: gm.id, admitted: false, playsHere: false, ...s });
  assert.equal(actingRefusal("gm", at(gm)), undefined);
  assert.equal(reason(actingRefusal("gm", at(admin))), "not-gm", "another GM's world");
  assert.equal(reason(actingRefusal("gm", at(acct("g")))), "not-gm", "the world's GM without the gm role");
  assert.equal(reason(actingRefusal("player", at(player))), "no-character");
  assert.equal(actingRefusal("player", at(player, { playsHere: true })), undefined);
  assert.equal(reason(actingRefusal("player", at(player, { playsHere: true, level: "world" }))), "no-character");
  const watcher = acct("w", "spectator");
  assert.equal(reason(actingRefusal("spectator", at(watcher))), "not-admitted");
  assert.equal(actingRefusal("spectator", at(watcher, { admitted: true })), undefined);
  assert.equal(reason(actingRefusal("spectator", at(player, { admitted: true }))), "not-admitted", "without the spectator role");
  assert.equal(reason(actingRefusal("spectator", at(watcher, { admitted: true, level: "campaign" }))), "not-admitted");
  assert.equal(reason(actingRefusal("admin", at(admin))), "admin-outside-worlds");
});

test("authoring: only as GM, and never while acting as a character (API-8, P5b-9)", () => {
  assert.equal(authoringRefusal({ as: "gm" }), undefined);
  assert.equal(reason(authoringRefusal({ as: "gm" }, "some-character")), "acting-as");
  assert.equal(reason(authoringRefusal({ as: "player" })), "not-gm");
  assert.equal(reason(authoringRefusal({ as: "spectator" })), "not-gm");
  assert.equal(actingAsRefusal({ as: "gm", userId: gm.id }, { playerUserId: player.id }), undefined);
  assert.equal(actingAsRefusal({ as: "player", userId: player.id }, { playerUserId: player.id }), undefined);
  assert.equal(reason(actingAsRefusal({ as: "player", userId: player.id }, { playerUserId: other.id })), "not-your-character");
  assert.equal(reason(actingAsRefusal({ as: "spectator", userId: player.id }, { playerUserId: player.id })), "not-your-character");
});
