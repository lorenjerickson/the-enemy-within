/**
 * The revised contracts' tests (G1; check 6 S1, S2, S5, S6, S7, S10). Any implementation of the accounts, scopes and
 * authoring repositories must pass them: the in-memory one (packages/services/tests) and PostgreSQL's (packages/db).
 * Every test makes its own people and worlds, so tests share a store without seeing each other, and most run two
 * worlds side by side.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { UUID_V7, type WorldId } from "@wanderlust/domain";
import type { AccountsRepository } from "../accounts.ts";
import type { AuthoringRepository } from "../authoring.ts";
import type { ScopesRepository } from "../scopes.ts";
import { stampProved, type WorldScope } from "../scope.ts";
import { isServiceError, type ServiceErrorKind } from "../errors.ts";

export type Repositories = { accounts: AccountsRepository; scopes: ScopesRepository; authoring: AuthoringRepository };
/** Gives the repositories over one store; `close` is called once, after the last test. */
export type Make = () => Promise<Repositories & { close(): Promise<void> }>;

const unique = () => Math.random().toString(36).slice(2, 10);
const email = (who: string) => `${who}-${unique()}@example.test`;
const NOWHERE_WORLD = "01938a4e-7c1f-7a3b-9d2e-000000000999" as WorldId;

async function rejects(p: Promise<unknown>, kind: ServiceErrorKind, reason?: string) {
  await assert.rejects(p, (e: unknown) => {
    assert.ok(isServiceError(e, kind), `expected ${kind}, got ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}`);
    if (reason) assert.equal(e.reason, reason);
    return true;
  });
}

function withRepositories(make: Make) {
  let repos: (Repositories & { close(): Promise<void> }) | undefined;
  test.after(async () => repos?.close());
  return async () => (repos ??= await make());
}

export function accountsContract(make: Make) {
  const repos = withRepositories(make);

  test("accounts: made with roles, found by id and by email case aside; an email in use is a conflict", async () => {
    const { accounts } = await repos();
    const address = email("Ada");
    const ada = await accounts.create(address, ["player", "gm"]);
    assert.match(ada.id, UUID_V7);
    assert.deepEqual(ada.roles, ["gm", "player"]);
    assert.equal(ada.auth0Subject, null);
    assert.equal((await accounts.byId(ada.id))?.email, address);
    assert.equal((await accounts.byEmail(address.toUpperCase()))?.id, ada.id);
    assert.equal(await accounts.byEmail(email("nobody")), undefined);
    await rejects(accounts.create(address.toUpperCase(), ["player"]), "conflict");
  });

  test("accounts: roles granted and revoked; the last admin can't lose the role or be removed (A4)", async () => {
    const { accounts } = await repos();
    const a = await accounts.create(email("admin"), ["admin"]);
    const b = await accounts.create(email("b"), []);
    await accounts.grant(b.id, "gm");
    await accounts.grant(b.id, "gm");
    assert.deepEqual((await accounts.byId(b.id))?.roles, ["gm"]);
    await accounts.revoke(b.id, "gm");
    assert.deepEqual((await accounts.byId(b.id))?.roles, []);
    await accounts.grant(b.id, "admin");
    await accounts.revoke(a.id, "admin");
    await accounts.remove(a.id);
    assert.ok((await accounts.byId(a.id))?.removedAt instanceof Date, "removed, identity kept");
    // The store is shared with other tests: leave b as the only admin.
    for (const other of (await accounts.list()).filter((x) => x.roles.includes("admin") && !x.removedAt && x.id !== b.id))
      await accounts.revoke(other.id, "admin");
    await rejects(accounts.revoke(b.id, "admin"), "refused", "last-admin");
    await rejects(accounts.remove(b.id), "refused", "last-admin");
  });

  test("invitations: inviting makes the account in the same step; sent and accepted are recorded", async () => {
    const { accounts } = await repos();
    const gm = await accounts.create(email("gm"), ["gm"]);
    const inv = await accounts.invite(gm.id, email("Grace"), ["player"]);
    assert.match(inv.id, UUID_V7);
    assert.equal((await accounts.byId(inv.userId))?.email, inv.email);
    assert.deepEqual((await accounts.byId(inv.userId))?.roles, ["player"]);
    await accounts.markSent(inv.id);
    await accounts.markAccepted(inv.id);
    const found = (await accounts.invitations()).find((i) => i.id === inv.id);
    assert.ok(found?.sentAt instanceof Date && found.acceptedAt instanceof Date);
    await rejects(accounts.invite(gm.id, inv.email, ["player"]), "conflict");
  });
}

export function scopesContract(make: Make) {
  const repos = withRepositories(make);
  const gms = async () => {
    const { accounts } = await repos();
    return [(await accounts.create(email("gm-a"), ["gm"])).id, (await accounts.create(email("gm-b"), ["gm"])).id] as const;
  };

  test("worlds: a GM makes worlds and sees only their own", async () => {
    const { scopes } = await repos();
    const [a, b] = await gms();
    const wa = await scopes.createWorld(a, "Victorian London", "victorian");
    await scopes.createWorld(b, "Ravenloft");
    assert.deepEqual([wa.level, wa.as], ["world", "gm"]);
    assert.match(wa.worldId, UUID_V7);
    assert.deepEqual((await scopes.worldsOf(a)).map((w) => w.name), ["Victorian London"]);
    assert.equal((await scopes.world(wa)).namingTheme, "victorian");
  });

  test("campaigns and runs: made in their parent's scope, each listed only there", async () => {
    const { scopes } = await repos();
    const [a, b] = await gms();
    const wa = await scopes.createWorld(a, "A");
    const wb = await scopes.createWorld(b, "B");
    const ca = await scopes.createCampaign(wa, "The Enemy Within");
    await scopes.createCampaign(wb, "Other");
    assert.deepEqual((await scopes.campaigns(wa)).map((c) => c.name), ["The Enemy Within"]);
    assert.equal((await scopes.campaign(ca)).pinnedWorldVersionId, null, "nothing published yet");
    const ra = await scopes.createRun(ca, "Tuesday group");
    assert.equal(ra.level, "run");
    assert.deepEqual((await scopes.runs(ca)).map((r) => [r.name, r.status]), [["Tuesday group", "set-up"]]);
  });

  test("proving an address: the chain must hold, and a GM must be the world's GM; nothing else is confirmed", async () => {
    const { scopes } = await repos();
    const [a, b] = await gms();
    const wa = await scopes.createWorld(a, "A");
    const wb = await scopes.createWorld(b, "B");
    const ca = await scopes.createCampaign(wa, "CA");
    const cb = await scopes.createCampaign(wb, "CB");
    const ra = await scopes.createRun(ca, "RA");
    const proved = await scopes.prove(a, { worldId: wa.worldId, campaignId: ca.campaignId, runId: ra.runId }, "gm");
    assert.deepEqual([proved.level, proved.worldId, proved.campaignId, proved.runId], ["run", wa.worldId, ca.campaignId, ra.runId]);
    await rejects(scopes.prove(a, { worldId: wa.worldId, campaignId: cb.campaignId }, "gm"), "not-found");
    await rejects(scopes.prove(b, { worldId: wb.worldId, campaignId: cb.campaignId, runId: ra.runId }, "gm"), "not-found");
    await rejects(scopes.prove(a, { worldId: NOWHERE_WORLD }, "gm"), "not-found");
    await rejects(scopes.prove(b, { worldId: wa.worldId }, "gm"), "not-found"); // no standing there: as if it didn't exist
    await rejects(scopes.prove(b, { worldId: wa.worldId }, "player"), "not-found"); // no character there (G2)
    // Even a scope that claims to be proved (as an implementation could stamp one) can't make another GM's campaign.
    const asPlayer = stampProved<WorldScope>({ level: "world", worldId: wa.worldId, userId: b, as: "player" });
    await rejects(scopes.createCampaign(asPlayer, "not theirs"), "forbidden");
  });
}

export function authoringContract(make: Make) {
  const repos = withRepositories(make);
  /** Two GMs, each with a world. */
  const setUp = async () => {
    const { accounts, scopes } = await repos();
    const a = (await accounts.create(email("gm-a"), ["gm"])).id;
    const b = (await accounts.create(email("gm-b"), ["gm"])).id;
    return { a, b, wa: await scopes.createWorld(a, "A"), wb: await scopes.createWorld(b, "B") };
  };
  const dagger = { name: "Rusty dagger", weight: 1, damage: { dice: "1d4", type: "piercing" } };

  test("authoring: an artifact is made and read back folded, with its links in order", async () => {
    const { authoring } = await repos();
    const { wa } = await setUp();
    const gem = await authoring.create(wa, { kind: "item", fields: { name: "Garnet", weight: 0 } });
    const box = await authoring.create(wa, { kind: "item", fields: { name: "Box", weight: 2 } });
    const made = await authoring.create(wa, {
      kind: "item",
      fields: dagger,
      gmFields: { secret: "the gem is paste" },
      links: [{ kind: "holds", to: gem.id }, { kind: "holds", to: box.id, gmOnly: true, attrs: { hidden: true } }],
    });
    assert.match(made.id, UUID_V7);
    assert.deepEqual([made.kind, made.origin, made.base], ["item", "world", 1]);
    const read = await authoring.get(wa, "item", made.id);
    assert.deepEqual(read?.fields, dagger);
    assert.deepEqual(read?.gmFields, { secret: "the gem is paste" });
    assert.deepEqual(read?.links.map((l) => [l.kind, l.to, l.gmOnly, l.layer]), [["holds", gem.id, false, "world"], ["holds", box.id, true, "world"]]);
    assert.deepEqual(read?.links[1]?.attrs, { hidden: true });
    assert.deepEqual((await authoring.list(wa, "item")).map((x) => x.fields.name), ["Box", "Garnet", "Rusty dagger"]);
  });

  test("authoring: a reference in the fields is invalid; a link to another world's artifact isn't found (D14a, D4)", async () => {
    const { authoring } = await repos();
    const { wa, wb } = await setUp();
    const there = await authoring.create(wb, { kind: "item", fields: { name: "Elsewhere" } });
    await rejects(authoring.create(wa, { kind: "item", fields: { name: "Bad", container: there.id } }), "invalid");
    await rejects(authoring.create(wa, { kind: "item", fields: { name: "Bad" }, links: [{ kind: "holds", to: there.id }] }), "not-found");
  });

  test("authoring: a revision names its base; a stale base is a conflict, so nobody overwrites anybody (S5)", async () => {
    const { authoring } = await repos();
    const { wa } = await setUp();
    const made = await authoring.create(wa, { kind: "item", fields: dagger });
    const first = await authoring.revise(wa, "item", made.id, made.base, { fields: { weight: 2 } });
    assert.equal(first.base, 2);
    assert.deepEqual(first.fields, { ...dagger, weight: 2 });
    await rejects(authoring.revise(wa, "item", made.id, made.base, { fields: { weight: 3 } }), "conflict");
    await rejects(authoring.revise(wa, "item", made.id, 7, { fields: { weight: 3 } }), "conflict");
    assert.equal((await authoring.get(wa, "item", made.id))?.fields.weight, 2);
  });

  test("authoring: typed by kind: fields are checked against the kind's shape, and another kind is not found (G1)", async () => {
    const { authoring } = await repos();
    const { wa } = await setUp();
    const made = await authoring.create(wa, { kind: "item", fields: dagger });
    const weight: number | undefined = made.fields.weight; // typed: an item's weight is a number
    assert.equal(weight, 1);
    await rejects(authoring.create(wa, { kind: "item", fields: { weight: 1 } as never }), "invalid"); // no name
    await rejects(authoring.create(wa, { kind: "item", fields: { name: "Anvil", weight: "heavy" } as never }), "invalid");
    await rejects(authoring.revise(wa, "item", made.id, made.base, { fields: { weight: -1 } }), "invalid");
    const lighter = await authoring.revise(wa, "item", made.id, made.base, { fields: { weight: 0.5 } }); // a change sets some fields
    assert.deepEqual(lighter.fields, { ...dagger, weight: 0.5 });
    assert.equal(await authoring.get(wa, "creature", made.id), undefined);
    await rejects(authoring.revise(wa, "creature", made.id, lighter.base, { fields: { name: "Wolf" } }), "not-found");
    await rejects(authoring.remove(wa, "script", made.id, lighter.base), "not-found");
    assert.deepEqual((await authoring.list(wa, "creature")).map((x) => x.id), []);
  });

  test("authoring: removing writes a tombstone; it's gone from reads, and its identity is never reused (S6)", async () => {
    const { authoring } = await repos();
    const { wa } = await setUp();
    const made = await authoring.create(wa, { kind: "item", fields: dagger });
    await rejects(authoring.remove(wa, "item", made.id, 0), "conflict");
    await authoring.remove(wa, "item", made.id, made.base);
    assert.equal(await authoring.get(wa, "item", made.id), undefined);
    assert.deepEqual((await authoring.list(wa, "item")).map((x) => x.id), []);
    const again = await authoring.create(wa, { kind: "item", fields: dagger });
    assert.notEqual(again.id, made.id);
  });

  test("authoring: script names are unique case aside within a world; discoveries within their scope (D14)", async () => {
    const { authoring, scopes } = await repos();
    const { wa, wb } = await setUp();
    await authoring.create(wa, { kind: "script", fields: { name: "OpenGate", code: "" } });
    await rejects(authoring.create(wa, { kind: "script", fields: { name: "opengate", code: "" } }), "refused", "name-taken");
    await authoring.create(wb, { kind: "script", fields: { name: "OpenGate", code: "" } }); // another world: fine
    const clue = await authoring.create(wa, { kind: "discovery", fields: { name: "A torn letter" } });
    await rejects(authoring.create(wa, { kind: "discovery", fields: { name: "A Torn Letter" } }), "refused", "name-taken");
    const ca = await scopes.createCampaign(wa, "C");
    await authoring.create(ca, { kind: "discovery", fields: { name: "A torn letter" } }); // the campaign's own story
    await authoring.remove(wa, "discovery", clue.id, clue.base);
    await authoring.create(wa, { kind: "discovery", fields: { name: "A torn letter" } }); // the name is free again
  });

  test("versions and pins: a campaign sees its world through the version it's pinned to", async () => {
    const { authoring, scopes } = await repos();
    const { wa } = await setUp();
    const made = await authoring.create(wa, { kind: "item", fields: dagger });
    const v1 = await authoring.publish(wa);
    assert.equal(v1.number, 1);
    const ca = await scopes.createCampaign(wa, "C");
    assert.equal((await scopes.campaign(ca)).pinnedWorldVersionId, v1.id, "pinned to the latest version when made");
    await authoring.revise(wa, "item", made.id, made.base, { fields: { weight: 5 } });
    assert.equal((await authoring.get(ca, "item", made.id))?.fields.weight, 1, "the draft isn't published yet");
    const v2 = await authoring.publish(wa);
    assert.equal(v2.number, 2);
    assert.equal((await authoring.get(ca, "item", made.id))?.fields.weight, 1, "still pinned to version 1");
    await authoring.pin(ca, v2.id);
    assert.equal((await authoring.get(ca, "item", made.id))?.fields.weight, 5);
    const later = await authoring.create(wa, { kind: "item", fields: { name: "Unpublished" } });
    assert.equal(await authoring.get(ca, "item", later.id), undefined, "not in the pinned version");
  });

  test("overlays: a campaign changes a world artifact in its own layer; the world's stays as it was", async () => {
    const { authoring, scopes } = await repos();
    const { wa } = await setUp();
    const gem = await authoring.create(wa, { kind: "item", fields: { name: "Garnet" } });
    const made = await authoring.create(wa, { kind: "item", fields: dagger, links: [{ kind: "holds", to: gem.id }] });
    await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    const seen = await authoring.get(ca, "item", made.id);
    assert.deepEqual([seen?.origin, seen?.base], ["world", 0], "no campaign revision yet");
    const over = await authoring.revise(ca, "item", made.id, 0, { fields: { weight: 3 }, links: [] });
    assert.deepEqual([over.fields.name, over.fields.weight, over.base, over.links.length], ["Rusty dagger", 3, 1, 0]);
    const world = await authoring.get(wa, "item", made.id);
    assert.deepEqual([world?.fields.weight, world?.links.length], [1, 1]);
    await rejects(authoring.revise(ca, "item", made.id, 0, { fields: { weight: 4 } }), "conflict");
    const back = await authoring.revise(ca, "item", made.id, 1, { links: [{ kind: "holds", to: gem.id }] });
    assert.deepEqual(back.links.map((l) => [l.to, l.layer]), [[gem.id, "campaign"]]);
  });

  test("overlays: discoveries can't be overlaid (M42)", async () => {
    const { authoring, scopes } = await repos();
    const { wa } = await setUp();
    const clue = await authoring.create(wa, { kind: "discovery", fields: { name: "The ledger" } });
    await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    await rejects(authoring.revise(ca, "discovery", clue.id, 0, { fields: { name: "Changed" } }), "refused", "not-overlaid");
  });

  test("two worlds side by side: neither sees the other's artifacts or versions, even by id (S2)", async () => {
    const { authoring, scopes } = await repos();
    const { wa, wb } = await setUp();
    const mine = await authoring.create(wa, { kind: "item", fields: dagger });
    const v = await authoring.publish(wa);
    assert.equal(await authoring.get(wb, "item", mine.id), undefined);
    assert.deepEqual(await authoring.list(wb, "item"), []);
    await rejects(authoring.revise(wb, "item", mine.id, 1, { fields: { weight: 9 } }), "not-found");
    await rejects(authoring.remove(wb, "item", mine.id, 1), "not-found");
    const cb = await scopes.createCampaign(wb, "CB");
    await rejects(authoring.pin(cb, v.id), "not-found");
  });

  test("only the GM authors: a scope proved as a player can't write (G1; G2 adds the rest)", async () => {
    const { authoring, scopes } = await repos();
    const { wa, b } = await setUp();
    await rejects(scopes.prove(b, { worldId: wa.worldId }, "player"), "not-found");
    const asPlayer = stampProved<WorldScope>({ level: "world", worldId: wa.worldId, userId: b, as: "player" });
    await rejects(authoring.create(asPlayer, { kind: "item", fields: dagger }), "forbidden");
  });
}
