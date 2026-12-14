/**
 * F3c's additions to the contracts: a campaign's players. The GM invites, lists and withdraws; the player lists their
 * invitations across worlds and joins. Both stores run them: services in memory, packages/db on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId } from "@wanderlust/domain";
import { isServiceError } from "../errors.ts";
import type { Make } from "./g1.ts";

const unique = () => Math.random().toString(36).slice(2, 10);

async function rejects(p: Promise<unknown>, code: string) {
  await assert.rejects(p, (e: unknown) => isServiceError(e) && (e.reason === code || e.kind === code));
}

export function campaignPlayersContract(make: Make) {
  let repos: Awaited<ReturnType<Make>> | undefined;
  test.after(async () => repos?.close());
  const setUp = async () => {
    const r = (repos ??= await make());
    const gm = (await r.accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    const wa = await r.scopes.createWorld(gm, `World ${unique()}`);
    const ca = await r.scopes.createCampaign(wa, "Undercity");
    const ada = (await r.accounts.create(`ada-${unique()}@example.test`, ["player"])).id;
    return { ...r, gm, wa, ca, ada };
  };

  test("the GM invites a player; the player sees it in any world and joins", async () => {
    const { scopes, ca, ada, gm } = await setUp();
    await scopes.invitePlayer(ca, ada);
    await scopes.invitePlayer(ca, ada); // again: no change
    const [p] = await scopes.campaignPlayers(ca);
    assert.deepEqual([p!.userId, p!.invitedBy, p!.joinedAt, p!.withdrawnAt], [ada, gm, null, null]);
    const mine = await scopes.invitedTo(ada);
    assert.deepEqual(mine.map((m) => [m.campaignId, m.campaignName, m.gmUserId, m.joinedAt]), [[ca.campaignId, "Undercity", gm, null]]);
    await scopes.joinCampaign(ada, ca.campaignId);
    await scopes.joinCampaign(ada, ca.campaignId); // again: no change
    assert.ok((await scopes.invitedTo(ada))[0]!.joinedAt instanceof Date);
    assert.ok((await scopes.campaignPlayers(ca))[0]!.joinedAt instanceof Date);
  });

  test("withdrawn before joining: gone from the player's list, and they can't join; invited again, it's new", async () => {
    const { scopes, ca, ada } = await setUp();
    await scopes.invitePlayer(ca, ada);
    await scopes.withdrawPlayer(ca, ada);
    assert.deepEqual(await scopes.invitedTo(ada), []);
    assert.ok((await scopes.campaignPlayers(ca))[0]!.withdrawnAt instanceof Date);
    await rejects(scopes.joinCampaign(ada, ca.campaignId), "not-found");
    await scopes.invitePlayer(ca, ada);
    assert.equal((await scopes.campaignPlayers(ca))[0]!.withdrawnAt, null);
    await scopes.joinCampaign(ada, ca.campaignId);
    await rejects(scopes.withdrawPlayer(ca, ada), "joined");
  });

  test("only the world's GM invites or lists; nobody joins a campaign they weren't invited to", async () => {
    const { accounts, scopes, ca, ada } = await setUp();
    const other = (await accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    const theirs = await scopes.createCampaign(await scopes.createWorld(other, `World ${unique()}`), "Elsewhere");
    await rejects(scopes.invitePlayer({ ...ca, userId: other } as typeof ca, ada), "forbidden");
    await rejects(scopes.campaignPlayers({ ...ca, userId: other } as typeof ca), "forbidden");
    await rejects(scopes.joinCampaign(ada, theirs.campaignId), "not-found");
    await rejects(scopes.joinCampaign(ada, "01938a4e-7c1f-7a3b-9d2e-0000000000ff" as CampaignId), "not-found");
  });
}
