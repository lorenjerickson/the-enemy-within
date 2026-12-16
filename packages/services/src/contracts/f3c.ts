/**
 * F3c's additions to the contracts: a campaign's players. The GM invites, lists and withdraws; the player lists their
 * invitations across worlds and joins. Both stores run them: services in memory, packages/db on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId } from "@wanderlust/domain";
import { isServiceError } from "../errors.ts";
import { newId } from "../ids.ts";
import type { RunEvent } from "@wanderlust/engine/run";
import type { Make } from "./g1.ts";
import type { MakeVersions } from "./f1.ts";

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

/** F3c2: a joined player acts in the campaign as a player: reads without GM-only parts, rolls once, makes one character. */
export function playerCharacterContract(make: Make) {
  let repos: Awaited<ReturnType<Make>> | undefined;
  test.after(async () => repos?.close());

  test("a joined player reads without GM-only parts, rolls health once, and makes one character", async () => {
    const r = (repos ??= await make());
    const gm = (await r.accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    const wa = await r.scopes.createWorld(gm, `World ${unique()}`);
    const ca = await r.scopes.createCampaign(wa, "Undercity");
    const ada = (await r.accounts.create(`ada-${unique()}@example.test`, ["player"])).id;
    const rat = await r.authoring.create(ca, { kind: "creature", fields: { name: "Cave rat", health: "1d6" }, gmFields: { secret: "fears light" } });
    const address = { worldId: wa.worldId, campaignId: ca.campaignId };

    await rejects(r.scopes.prove(ada, address, "player"), "not-found"); // not invited: as if it weren't there
    await r.scopes.invitePlayer(ca, ada);
    await rejects(r.scopes.prove(ada, address, "player"), "not-found"); // invited, not joined yet: still no standing
    await r.scopes.joinCampaign(ada, ca.campaignId);
    const pa = await r.scopes.prove(ada, address, "player");

    const seen = await r.authoring.list(pa, "creature");
    assert.deepEqual(seen.map((c) => [c.fields.name, c.gmFields]), [["Cave rat", null]]);
    await rejects(r.authoring.create(pa, { kind: "item", fields: { name: "Coin" } } as never), "forbidden");

    const place = (p: Awaited<ReturnType<typeof r.scopes.myPlace>>) => ({ characterId: p.characterId, healthDice: p.healthDice, healthRolls: p.healthRolls });
    const before = await r.scopes.myPlace(pa);
    assert.deepEqual(place(before), { characterId: null, healthDice: null, healthRolls: null });
    assert.ok(before.invitedAt instanceof Date && before.joinedAt instanceof Date && before.healthRolledAt === null && before.characterMadeAt === null);
    await rejects(r.scopes.createPlayerCharacter(pa, { fields: { name: "Wren" }, links: [{ kind: "creature", to: rat.id }] }), "not-rolled");
    const rolled = await r.scopes.recordHealthRoll(pa, "1d6", [4]);
    assert.deepEqual(place(rolled), { characterId: null, healthDice: "1d6", healthRolls: [4] });
    assert.ok(rolled.healthRolledAt instanceof Date);
    await rejects(r.scopes.recordHealthRoll(pa, "1d6", [6]), "rolled");
    const wren = await r.scopes.createPlayerCharacter(pa, { fields: { name: "Wren" }, links: [{ kind: "creature", to: rat.id }] });
    assert.equal(wren.fields.name, "Wren");
    const after = await r.scopes.myPlace(pa);
    assert.deepEqual(place(after), { characterId: wren.id, healthDice: "1d6", healthRolls: [4] });
    assert.ok(after.characterMadeAt instanceof Date);
    await rejects(r.scopes.createPlayerCharacter(pa, { fields: { name: "Wren again" } }), "made");
    // The GM sees it among the campaign's characters, and whose it is on the Players tab.
    assert.deepEqual((await r.authoring.list(ca, "character")).map((c) => c.fields.name), ["Wren"]);
    assert.equal((await r.scopes.campaignPlayers(ca))[0]!.characterId, wren.id);

    // F3c2b: the player changes their own character; the GM's own links stay; others' characters aren't theirs.
    const gmWren = (await r.authoring.get(ca, "character", wren.id))!;
    const noted = await r.authoring.revise(ca, "character", wren.id, gmWren.base, { links: [...gmWren.links.map(({ kind, to, gmOnly }) => ({ kind, to, gmOnly })), { kind: "picture", to: rat.id, gmOnly: true }] });
    const mine = (await r.authoring.get(pa, "character", wren.id))!;
    assert.equal(mine.links.some((l) => l.gmOnly), false);
    const changed = await r.scopes.changePlayerCharacter(pa, wren.id, mine.base, { fields: { name: "Wren Ashby", background: "Docks." }, links: mine.links.map(({ kind, to }) => ({ kind, to })) });
    assert.deepEqual([changed.fields.name, (changed.fields as Record<string, unknown>).background], ["Wren Ashby", "Docks."]);
    assert.equal((await r.authoring.get(ca, "character", wren.id))!.links.filter((l) => l.gmOnly).length, 1); // the GM's link stayed
    assert.equal(noted.base + 1, changed.base);
    // The Tavern stash: kept with the player's change, empty counts dropped.
    assert.deepEqual((await r.scopes.myPlace(pa)).stash, {});
    const stashed = await r.scopes.changePlayerCharacter(pa, wren.id, changed.base, { fields: { background: "Docks, again." }, stash: { [wren.id]: 2, gone: 0 } });
    assert.deepEqual((await r.scopes.myPlace(pa)).stash, { [wren.id]: 2 });
    assert.equal(stashed.base, changed.base + 1);
    await rejects(r.scopes.changePlayerCharacter(pa, wren.id, mine.base, { fields: { name: "Stale" } }), "conflict");
    const other = await r.authoring.create(ca, { kind: "character", fields: { name: "Old Whiskers" }, links: [{ kind: "creature", to: rat.id }] });
    await rejects(r.scopes.changePlayerCharacter(pa, other.id, other.base, { fields: { name: "Mine now" } }), "forbidden");
  });
}

/**
 * F3d1: a run's characters. Reading in a run folds the world version its campaign version was built on, that campaign
 * version, then the run's layer (D12); the GM's character changes in a run are events, projected into the run's layer.
 */
export function runCharactersContract(make: MakeVersions) {
  let repos: Awaited<ReturnType<MakeVersions>> | undefined;
  test.after(async () => repos?.close());

  test("a run reads its campaign version's characters; its own changes and characters are events in its layer", async () => {
    const r = (repos ??= await make());
    const gm = (await r.accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    const wa = await r.scopes.createWorld(gm, `World ${unique()}`);
    const rat = await r.authoring.create(wa, { kind: "creature", fields: { name: "Cave rat", health: "1d6" } });
    await r.authoring.publish(wa);
    const ca = await r.scopes.createCampaign(wa, "Undercity");
    const whiskers = await r.authoring.create(ca, { kind: "character", fields: { name: "Whiskers" }, links: [{ kind: "creature", to: rat.id }] });
    await r.authoring.publish(ca);
    const { scope: rs } = await r.runs.create(ca, "Night one");

    const names = async (s: Parameters<typeof r.authoring.list>[0]) => (await r.authoring.list(s, "character")).map((c) => c.fields.name);
    assert.deepEqual(await names(rs), ["Whiskers"]);
    assert.equal((await r.authoring.get(rs, "creature", rat.id))?.fields.name, "Cave rat"); // the world's, through both versions
    // A run's layer is written only by its events: authoring there is refused.
    await assert.rejects(r.authoring.create(rs as never, { kind: "character", fields: { name: "Sneaky" } as never }), /made in the run/);
    await assert.rejects(r.authoring.revise(rs as never, "character", whiskers.id, 1, { fields: { name: "Sneaky" } as never }), /made in the run/);
    const inRun = (await r.authoring.get(rs, "character", whiskers.id))!;
    assert.deepEqual(inRun.links.map((l) => [l.kind, l.to]), [["creature", rat.id]]);

    const write = (key: string, event: RunEvent) =>
      r.runs.append(rs, { idempotencyKey: key, decide: () => ({ ok: true, events: [event] }) });
    await write("bold", { type: "RunCharacterWritten", id: whiskers.id, made: false, fields: { name: "Whiskers the Bold" }, links: [{ kind: "creature", to: rat.id }] });
    const bold = (await r.authoring.get(rs, "character", whiskers.id))!;
    assert.deepEqual([bold.fields.name, bold.overlaid], ["Whiskers the Bold", true]);
    assert.equal((await r.authoring.get(ca, "character", whiskers.id))!.fields.name, "Whiskers"); // the campaign's is untouched

    const madeId = newId();
    await write("made", { type: "RunCharacterWritten", id: madeId, made: true, fields: { name: "Sewer guard" }, links: [{ kind: "creature", to: rat.id }] });
    assert.deepEqual(await names(rs), ["Sewer guard", "Whiskers the Bold"]);
    assert.deepEqual(await names(ca), ["Whiskers"]); // made in the run, it's the run's only
    assert.equal((await r.authoring.get(rs, "character", madeId as never))!.origin, "run");

    await write("back", { type: "RunCharacterGivenBack", id: whiskers.id });
    const back = (await r.authoring.get(rs, "character", whiskers.id))!;
    assert.deepEqual([back.fields.name, back.overlaid, back.links.length], ["Whiskers", false, 1]);

    // F5a: a discovery the GM makes, changes and removes in the run, written by its events.
    const clue = newId();
    await write("clue", { type: "RunDiscoveryWritten", id: clue, made: true, fields: { name: "Muddy boots", text: "Fresh mud." }, gmFields: { text: "The butler did it." }, links: [{ kind: "on", to: whiskers.id }] });
    const found = (await r.authoring.get(rs, "discovery", clue as never))!;
    assert.deepEqual([found.fields.name, found.gmFields?.text, found.origin, found.links.map((l) => l.to)], ["Muddy boots", "The butler did it.", "run", [whiskers.id]]);
    await write("clue2", { type: "RunDiscoveryWritten", id: clue, made: false, fields: { name: "Muddy boots", text: "Fresh red mud." }, gmFields: {}, links: [] });
    const changed = (await r.authoring.get(rs, "discovery", clue as never))!;
    assert.deepEqual([changed.fields.text, changed.gmFields?.text, changed.links.length], ["Fresh red mud.", "The butler did it.", 0]);
    assert.equal((await r.authoring.list(ca, "discovery")).length, 0); // the run's only
    await write("clue3", { type: "RunDiscoveryRemoved", id: clue, name: "Muddy boots" });
    assert.equal(await r.authoring.get(rs, "discovery", clue as never), undefined);

    // F5b: an objective the GM makes and removes in the run, the same way.
    const quest = newId();
    await write("quest", { type: "RunObjectiveWritten", id: quest, made: true, fields: { name: "Find the butler", text: "Where did he go?", party: true }, gmFields: { text: "The cellar." }, links: [{ kind: "for", to: whiskers.id }] });
    const q = (await r.authoring.get(rs, "objective", quest as never))!;
    assert.deepEqual([q.kind, q.fields.name, q.gmFields?.text, q.origin, q.links.map((l) => l.to)], ["objective", "Find the butler", "The cellar.", "run", [whiskers.id]]);
    assert.equal((await r.authoring.list(ca, "objective")).length, 0);
    await write("quest2", { type: "RunObjectiveRemoved", id: quest, name: "Find the butler" });
    assert.equal(await r.authoring.get(rs, "objective", quest as never), undefined);
  });
}
