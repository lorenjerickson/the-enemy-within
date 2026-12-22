/** The G2 calls end to end over HTTP, on in-memory stores (G2 task 8): each one's success and its refusals. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { Outbox } from "../src/mail/mailer.ts";
import { setUp } from "./helpers.ts";

async function signedIn() {
  const t = await setUp([], new Outbox());
  const loren = await t.token("email|loren", "loren@example.test");
  const first = await t.call("/me", loren);
  return { ...t, loren, me: first.body };
}

test("me: the first admin is asked for a name, sets it, and sees their worlds", async () => {
  const { app, call, loren, me } = await signedIn();
  try {
    assert.equal(me.name, null);
    assert.deepEqual(me.roles, ["admin", "gm"]);
    assert.equal((await call("/me/name", loren, { method: "PUT", json: { name: "  " } })).status, 400);
    assert.equal((await call("/me/name", loren, { method: "PUT", json: { name: "Loren" } })).body.name, "Loren");
    const world = await call("/worlds", loren, { method: "POST", json: { name: "Valdris" } });
    assert.equal(world.status, 201);
    assert.deepEqual((await call("/me", loren)).body.worlds, [{ id: world.body.id, name: "Valdris", namingTheme: null, systemId: "turn-of-the-century" }]);
    assert.deepEqual((await call(`/worlds/${world.body.id}/campaigns`, loren)).body, []);
    assert.equal((await call("/worlds", loren, { method: "POST", json: {} })).body.error, "invalid");
  } finally {
    await app.close();
  }
});

test("invitations: a GM invites by name and email; the mail names the GM; the invitee signs in and it's accepted", async () => {
  const { app, call, loren, token, mailer } = await signedIn();
  try {
    await call("/me/name", loren, { method: "PUT", json: { name: "Loren" } });
    const inv = await call("/invitations", loren, { method: "POST", json: { name: "Kim", email: "kim@example.test", roles: ["player"] } });
    assert.equal(inv.status, 201);
    assert.ok(inv.body.sentAt, "marked sent once the mail went");
    const sent = (mailer as Outbox).sent;
    assert.equal(sent.length, 1);
    assert.equal(sent[0].subject, "Loren invited you to play");
    assert.equal((await call("/invitations", loren, { method: "POST", json: { name: "Kim", email: "KIM@example.test", roles: ["player"] } })).status, 409, "an email in use");
    assert.equal((await call("/invitations", loren, { method: "POST", json: { name: "Al", email: "al@example.test", roles: ["admin"] } })).status, 400, "admin isn't given by invitation");
    const kim = await token("email|kim", "kim@example.test");
    const kimMe = (await call("/me", kim)).body;
    assert.equal(kimMe.name, "Kim");
    assert.deepEqual(kimMe.roles, ["player"]);
    assert.ok((await call("/invitations", loren)).body[0].acceptedAt);
    assert.equal((await call("/invitations", kim)).status, 403, "a player can't invite or see invitations");
    const typo = (await call("/invitations", loren, { method: "POST", json: { name: "Jim", email: "jim@gmaill.test", roles: ["player"] } })).body;
    const kimInvite = (await call("/invitations", loren)).body.find((i: { email: string }) => i.email === "kim@example.test");
    assert.equal((await call(`/invitations/${kimInvite.id}`, loren, { method: "DELETE" })).body.reason, "accepted");
    assert.equal((await call(`/invitations/${typo.id}`, kim, { method: "DELETE" })).status, 403, "only an admin revokes");
    assert.equal((await call(`/invitations/${typo.id}`, loren, { method: "DELETE" })).status, 204);
    assert.equal((await call("/invitations", loren, { method: "POST", json: { name: "Jim", email: "jim@gmaill.test", roles: ["player"] } })).status, 201, "the address can be invited again");
    assert.equal((await call("/worlds", kim, { method: "POST", json: { name: "Mine" } })).status, 403, "a player can't make worlds");
  } finally {
    await app.close();
  }
});

test("invitations: if the mail fails, the invitation is kept unsent", async () => {
  const failing = { send: async () => { throw new Error("down"); } };
  const t = await setUp([], failing);
  try {
    const loren = await t.token("email|loren", "loren@example.test");
    const inv = await t.call("/invitations", loren, { method: "POST", json: { name: "Kim", email: "kim@example.test", roles: ["player"] } });
    assert.equal(inv.status, 201);
    assert.equal(inv.body.sentAt, null);
  } finally {
    await t.app.close();
  }
});

test("users: everyone with roles; A4's rules for granting and taking; the second-admin suggestion", async () => {
  const { app, call, loren, token, me } = await signedIn();
  try {
    await call("/invitations", loren, { method: "POST", json: { name: "Gail", email: "gail@example.test", roles: ["gm"] } });
    const gail = await token("email|gail", "gail@example.test");
    const gailId = (await call("/me", gail)).body.id;
    const list = await call("/admin/users", loren);
    assert.equal(list.body.users.length, 2);
    assert.equal(list.body.suggestSecondAdmin, true);
    assert.equal((await call(`/admin/users/${gailId}/roles/player`, gail, { method: "PUT" })).body.roles.includes("player"), true, "a GM grants player");
    const noAdmin = await call(`/admin/users/${gailId}/roles/admin`, gail, { method: "PUT" });
    assert.equal(noAdmin.status, 422);
    assert.equal(noAdmin.body.reason, "admin-only");
    assert.equal((await call(`/admin/users/${me.id}/roles/gm`, gail, { method: "DELETE" })).body.reason, "admin-only", "only an admin takes gm");
    assert.equal((await call(`/admin/users/${me.id}/roles/gm`, loren, { method: "DELETE" })).body.reason, "own-gm");
    assert.equal((await call(`/admin/users/${me.id}/roles/admin`, loren, { method: "DELETE" })).body.reason, "last-admin");
    await call(`/admin/users/${gailId}/roles/admin`, loren, { method: "PUT" });
    assert.equal((await call("/admin/users", loren)).body.suggestSecondAdmin, false);
    assert.deepEqual((await call(`/admin/users/${me.id}/roles/admin`, loren, { method: "DELETE" })).body.roles, ["gm"], "with a second admin, stepping down works");
    assert.equal((await call(`/admin/users/${gailId}/roles/wizard`, gail, { method: "PUT" })).status, 404);
    assert.equal((await call(`/admin/users/01938a4e-7c1f-7a3b-9d2e-000000000999/roles/player`, gail, { method: "PUT" })).status, 404);
  } finally {
    await app.close();
  }
});

test("spectators: the run's GM admits and dismisses; nobody else can; acting-as refuses the change", async () => {
  const { app, call, loren, token, repos, me } = await signedIn();
  try {
    await call("/invitations", loren, { method: "POST", json: { name: "Sam", email: "sam@example.test", roles: ["spectator"] } });
    const sam = await token("email|sam", "sam@example.test");
    const samId = (await call("/me", sam)).body.id;
    const world = await repos.scopes.createWorld(me.id, "Valdris");
    const run = await repos.scopes.createRun(await repos.scopes.createCampaign(world, "C"), "R");
    const base = `/worlds/${run.worldId}/campaigns/${run.campaignId}/runs/${run.runId}/spectators`;
    assert.equal((await call(`${base}/${samId}`, loren, { method: "PUT" })).status, 204);
    assert.deepEqual((await call(base, loren)).body, { userIds: [samId] });
    assert.equal((await call(base, sam)).status, 403);
    assert.equal((await call(`${base}/${samId}`, loren, { method: "DELETE", actingAs: "a-character" })).body.reason, "acting-as");
    assert.equal((await call(`${base}/${samId}`, loren, { method: "DELETE" })).status, 204);
    assert.deepEqual((await call(base, loren)).body, { userIds: [] });
  } finally {
    await app.close();
  }
});
