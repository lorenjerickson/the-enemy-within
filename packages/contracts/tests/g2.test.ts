import { test } from "node:test";
import assert from "node:assert/strict";
import { CreateInvitation, CreateWorld, G2_ROUTES, Invitation, Me, Users } from "../src/index.ts";

const id = "01938a4e-7c1f-7a3b-9d2e-000000000001";

test("invitations: an email and at least one role, each once; admin is never given by invitation (A3, A4)", () => {
  assert.ok(CreateInvitation.safeParse({ name: "Kim", email: "kim@example.test", roles: ["player"] }).success);
  assert.ok(CreateInvitation.safeParse({ name: "Kim", email: "kim@example.test", roles: ["player", "gm"] }).success);
  assert.ok(!CreateInvitation.safeParse({ name: "Kim", email: "kim@example.test", roles: [] }).success);
  assert.ok(!CreateInvitation.safeParse({ name: "Kim", email: "kim@example.test", roles: ["player", "player"] }).success);
  assert.ok(!CreateInvitation.safeParse({ name: "Kim", email: "kim@example.test", roles: ["admin"] }).success);
  assert.ok(!CreateInvitation.safeParse({ email: "not an email", roles: ["player"] }).success);
  const sent = { id, email: "kim@example.test", roles: ["player"], invitedBy: id, createdAt: "2026-12-11T00:00:00.000Z", sentAt: null, acceptedAt: null };
  assert.ok(Invitation.safeParse(sent).success);
});

test("worlds: a name is needed and trimmed; me and users parse", () => {
  assert.equal(CreateWorld.parse({ name: "  Valdris " }).name, "Valdris");
  assert.ok(!CreateWorld.safeParse({ name: "   " }).success);
  assert.ok(Me.safeParse({ id, name: "Loren", email: "loren@example.test", roles: ["admin", "gm"], worlds: [{ id, name: "Valdris", namingTheme: null, systemId: "turn-of-the-century" }], watching: [{ worldId: id, campaignId: id, runId: id, runName: "Night at the inn", worldName: "Valdris", status: "in-session", session: 2 }] }).success);
  assert.ok(Users.safeParse({ users: [{ id, name: null, email: "loren@example.test", roles: ["admin"], removed: false }], suggestSecondAdmin: true }).success);
  assert.ok(!Me.safeParse({ id: "1", name: null, email: "loren@example.test", roles: [], worlds: [] }).success, "ids are UUIDs");
});

test("routes: every path is unique per method, and run paths carry their campaign and world (EV47)", () => {
  const keys = Object.values(G2_ROUTES).map((r) => `${r.method} ${r.path}`);
  assert.equal(new Set(keys).size, keys.length);
  for (const r of Object.values(G2_ROUTES)) if (r.path.includes("/runs/")) assert.match(r.path, /^\/worlds\/:w\/campaigns\/:c\/runs\/:r/);
});
