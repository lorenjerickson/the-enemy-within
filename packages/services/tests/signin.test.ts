import { test } from "node:test";
import assert from "node:assert/strict";
import { inMemoryRepositories, isServiceError, signIn } from "../src/index.ts";

const noAccount = (e: unknown) => isServiceError(e, "refused") && e.reason === "no-account";

test("sign-in: the first admin from settings on an empty server, then by identity (API-6a, M1)", async () => {
  const { accounts } = inMemoryRepositories();
  const me = await signIn(accounts, { subject: "email|1", email: "Loren@Example.test" }, "loren@example.test");
  assert.deepEqual(me.roles, ["admin", "gm"]);
  assert.equal(me.auth0Subject, "email|1");
  assert.equal((await signIn(accounts, { subject: "email|1", email: null }, "loren@example.test")).id, me.id, "linked: no email needed");
  await assert.rejects(signIn(accounts, { subject: "email|2", email: "loren2@example.test" }, "loren2@example.test"), noAccount, "settings do nothing once an admin exists");
});

test("sign-in: an invitee's first sign-in links the identity and accepts the invitation; strangers are refused (J7)", async () => {
  const { accounts } = inMemoryRepositories();
  const gm = await accounts.create("gm@example.test", ["gm", "admin"]);
  const inv = await accounts.invite(gm.id, "kim@example.test", ["player"], "Kim");
  const kim = await signIn(accounts, { subject: "email|kim", email: "KIM@example.test" });
  assert.equal(kim.id, inv.userId);
  assert.ok((await accounts.invitations())[0].acceptedAt);
  await assert.rejects(signIn(accounts, { subject: "email|x", email: "stranger@example.test" }), (e) => noAccount(e) && /stranger@example\.test/.test((e as Error).message));
  await assert.rejects(signIn(accounts, { subject: "email|y", email: null }), noAccount);
  await accounts.remove(kim.id);
  await assert.rejects(signIn(accounts, { subject: "email|kim", email: "kim@example.test" }), noAccount, "a removed account");
});
