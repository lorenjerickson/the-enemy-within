/**
 * G2's additions to the contracts: signing in (linking an Auth0 identity, the first admin). Its own suite, on its own
 * store: the first admin needs a store with no admin yet, so this runs before anything in it grants admin.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { UserId } from "@wanderlust/domain";
import { isServiceError, type ServiceErrorKind } from "../errors.ts";
import type { Make, Repositories } from "./g1.ts";

const unique = () => Math.random().toString(36).slice(2, 10);
const email = (who: string) => `${who}-${unique()}@example.test`;

async function rejects(p: Promise<unknown>, kind: ServiceErrorKind) {
  await assert.rejects(p, (e: unknown) => {
    assert.ok(isServiceError(e, kind), `expected ${kind}, got ${e instanceof Error ? e.message : String(e)}`);
    return true;
  });
}

export function signInContract(make: Make) {
  let repos: (Repositories & { close(): Promise<void> }) | undefined;
  test.after(async () => repos?.close());
  const store = async () => (repos ??= await make());

  test("sign-in: the first admin comes from settings, once; after that the setting does nothing (API-6a)", async () => {
    const { accounts } = await store();
    const loren = email("Loren");
    const first = await accounts.firstAdmin(loren.toUpperCase());
    assert.deepEqual(first?.roles, ["admin", "gm"]);
    assert.equal((await accounts.byEmail(loren))?.id, first?.id, "found by email case aside");
    assert.equal(await accounts.firstAdmin(email("Someone")), undefined, "an admin exists: nothing happens");
    assert.equal(await accounts.firstAdmin(loren), undefined);
    assert.equal((await accounts.list()).filter((a) => a.roles.includes("admin")).length, 1);
  });

  test("sign-in: an existing account named in settings gets admin and gm, while there's still no admin", async () => {
    const fresh = await make(); // a store with no admin yet
    try {
      const kim = await fresh.accounts.create(email("Kim"), ["player"]);
      const made = await fresh.accounts.firstAdmin(kim.email);
      assert.equal(made?.id, kim.id);
      assert.deepEqual(made?.roles, ["admin", "gm", "player"]);
    } finally {
      await fresh.close();
    }
  });

  test("names: given at invitation or creation, trimmed, editable by rename; blank clears it", async () => {
    const { accounts } = await store();
    const gm = await accounts.create(email("gm"), ["gm"], "  Loren ");
    assert.equal(gm.name, "Loren");
    const inv = await accounts.invite(gm.id, email("kim"), ["player"], "Kim");
    assert.deepEqual(inv.roles, ["player"], "roles come back as a list (PostgreSQL's enum arrays)");
    assert.deepEqual((await accounts.invitations()).find((i) => i.id === inv.id)?.roles, ["player"]);
    assert.equal((await accounts.byId(inv.userId))?.name, "Kim");
    assert.equal((await accounts.create(email("anon"), []))?.name, null);
    assert.equal((await accounts.rename(gm.id, "Loren E.")).name, "Loren E.");
    assert.equal((await accounts.rename(gm.id, "   ")).name, null);
  });

  test("invitations: one not yet accepted can be revoked, taking its account, so the address can be invited again", async () => {
    const { accounts } = await store();
    const gm = await accounts.create(email("gm"), ["gm"]);
    const typo = email("typo");
    const inv = await accounts.invite(gm.id, typo, ["player"], "Typo");
    await accounts.revokeInvitation(inv.id);
    assert.equal((await accounts.invitations()).some((i) => i.id === inv.id), false);
    assert.equal(await accounts.byEmail(typo), undefined);
    const again = await accounts.invite(gm.id, typo, ["player"], "Typo");
    await rejects(accounts.revokeInvitation(inv.id), "not-found");
    await accounts.markAccepted(again.id);
    await rejects(accounts.revokeInvitation(again.id), "refused");
    const linked = await accounts.invite(gm.id, email("linked"), ["player"]);
    await accounts.linkSubject(linked.userId, `email|${unique()}`);
    await rejects(accounts.revokeInvitation(linked.id), "refused");
  });

  test("sign-in: an Auth0 identity is linked on first sign-in; again changes nothing; a second identity is a conflict (M1)", async () => {
    const { accounts } = await store();
    const ada = await accounts.create(email("Ada"), ["player"]);
    const sub = `email|${unique()}`;
    assert.equal(await accounts.bySubject(sub), undefined);
    const linked = await accounts.linkSubject(ada.id, sub);
    assert.equal(linked.auth0Subject, sub);
    assert.equal((await accounts.bySubject(sub))?.id, ada.id);
    assert.equal((await accounts.linkSubject(ada.id, sub)).auth0Subject, sub, "the same link again: no change");
    await rejects(accounts.linkSubject(ada.id, `email|${unique()}`), "conflict");
    const bo = await accounts.create(email("Bo"), ["player"]);
    await rejects(accounts.linkSubject(bo.id, sub), "conflict");
    await rejects(accounts.linkSubject("01938a4e-7c1f-7a3b-9d2e-000000000998" as UserId, `email|${unique()}`), "not-found");
  });
}

export function spectatorsContract(make: Make) {
  let repos: (Repositories & { close(): Promise<void> }) | undefined;
  test.after(async () => repos?.close());
  const store = async () => (repos ??= await make());

  test("spectators: the run's GM admits and removes them; only the admitted watch, and can't author (M4)", async () => {
    const { accounts, scopes, authoring } = await store();
    const gm = (await accounts.create(email("gm"), ["gm"])).id;
    const other = (await accounts.create(email("other-gm"), ["gm"])).id;
    const sam = (await accounts.create(email("Sam"), ["spectator"])).id;
    const pat = (await accounts.create(email("Pat"), ["player"])).id;
    const world = await scopes.createWorld(gm, "Valdris");
    const run = await scopes.createRun(await scopes.createCampaign(world, "C"), "R");
    const address = { worldId: run.worldId, campaignId: run.campaignId, runId: run.runId };

    await rejects(scopes.prove(sam, address, "spectator"), "not-found"); // no standing in this world yet
    await scopes.admitSpectator(run, sam);
    await scopes.admitSpectator(run, sam);
    assert.deepEqual(await scopes.spectators(run), [sam]);
    const watching = await scopes.prove(sam, address, "spectator");
    assert.equal(watching.as, "spectator");
    await rejects(scopes.prove(sam, { worldId: run.worldId, campaignId: run.campaignId }, "spectator"), "forbidden");
    await rejects(authoring.create(watching as never, { kind: "item", fields: { name: "Nope" } }), "forbidden");

    await rejects(scopes.admitSpectator(run, pat), "refused");
    await rejects(scopes.admitSpectator(run, "01938a4e-7c1f-7a3b-9d2e-000000000997" as UserId), "not-found");
    const otherWorld = await scopes.createWorld(other, "Ashfall");
    const otherRun = await scopes.createRun(await scopes.createCampaign(otherWorld, "C2"), "R2");
    await rejects(scopes.prove(sam, { worldId: otherRun.worldId, campaignId: otherRun.campaignId, runId: otherRun.runId }, "spectator"), "not-found");
    await rejects(scopes.spectators(watching), "forbidden");
    await rejects(scopes.admitSpectator(watching, pat), "forbidden");

    await scopes.removeSpectator(run, sam);
    assert.deepEqual(await scopes.spectators(run), []);
    await rejects(scopes.prove(sam, address, "spectator"), "not-found");
  });
}
