/**
 * G4's contract for a run's event store (g4-tasks.md task 2; G0c EV1–EV9, EV12, EV20, EV24): positions with no gaps,
 * the expected position, the same key twice, refusals that record nothing, two writers at once, GM-only events kept
 * from spectators, snapshots at a session's end, a closed run and a rebuild that matches. Both stores run it.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { isServiceError, type ServiceErrorKind } from "../errors.ts";
import { command, createRun, rebuildCheck, type RunsRepository } from "../runs.ts";
import type { Repositories } from "./g1.ts";

export type RunRepositories = Repositories & { runs: RunsRepository };
export type MakeRuns = () => Promise<RunRepositories & { close(): Promise<void> }>;

const unique = () => Math.random().toString(36).slice(2, 10);
const key = () => `k-${unique()}-${unique()}`;

async function rejects(p: Promise<unknown>, kind: ServiceErrorKind, reason?: string) {
  await assert.rejects(p, (e: unknown) => {
    assert.ok(isServiceError(e, kind), `expected ${kind}, got ${e instanceof Error ? e.message : String(e)}`);
    if (reason) assert.equal((e as { reason?: string }).reason, reason);
    return true;
  });
}

export function runStoreContract(make: MakeRuns) {
  let repos: (RunRepositories & { close(): Promise<void> }) | undefined;
  test.after(async () => repos?.close());
  const setUp = async () => {
    const r = (repos ??= await make());
    const gm = (await r.accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    const world = await r.scopes.createWorld(gm, `World ${unique()}`);
    const campaign = await r.scopes.createCampaign(world, `Campaign ${unique()}`);
    const { scope: run, appended } = await createRun(r.runs, campaign, "Night at the inn");
    return { ...r, gm, world, campaign, run, appended };
  };

  test("a run starts its stream with RunCreated at position 1", async () => {
    const { runs, campaign, run, appended } = await setUp();
    assert.equal(appended.position, 1);
    assert.equal(appended.events[0]!.event.type, "RunCreated");
    assert.deepEqual(await runs.current(run), { state: { name: "Night at the inn", status: "not-started", session: 0, gameTime: 28800 }, position: 1 });
    assert.deepEqual((await runs.list(campaign)).map((r) => [r.name, r.state.status, r.position]), [["Night at the inn", "not-started", 1]]);
  });

  test("positions run on with no gaps; the same key twice records once; a refusal records nothing", async () => {
    const { runs, run } = await setUp();
    const k = key();
    await command(runs, run, key(), { type: "open-session" });
    const first = await command(runs, run, k, { type: "begin-session" });
    assert.deepEqual([first.position, first.repeated, first.events.map((e) => e.event.type)], [3, false, ["SessionBegun"]]);
    const again = await command(runs, run, k, { type: "begin-session" });
    assert.deepEqual([again.position, again.repeated, again.events[0]!.position], [3, true, 3]);
    await rejects(command(runs, run, key(), { type: "begin-session" }), "refused", "session-in-progress");
    await rejects(command(runs, run, key(), { type: "roll", expression: "lots", visibility: "open" }), "refused", "not-dice");
    await rejects(command(runs, run, key(), { type: "advance-clock", minutes: 30 }, 2), "refused", "stale");
    const clock = await command(runs, run, key(), { type: "advance-clock", minutes: 30 }, 3);
    assert.equal(clock.position, 4);
    const read = await runs.read(run);
    assert.deepEqual(read.map((e) => e.position), [1, 2, 3, 4]);
    assert.deepEqual(read.map((e) => e.session), [0, 0, 1, 1]);
    assert.equal(read[3]!.gameTime, 28800 + 1800);
    assert.deepEqual((await runs.read(run, 1, 2)).map((e) => e.position), [2]);
  });

  test("two writers at once: both recorded, one after the other, never mixed", async () => {
    const { runs, run } = await setUp();
    const results = await Promise.all(Array.from({ length: 8 }, () => command(runs, run, key(), { type: "advance-clock", minutes: 5 })));
    assert.deepEqual(results.map((r) => r.position).sort((a, b) => a - b), [2, 3, 4, 5, 6, 7, 8, 9]);
    const events = await runs.read(run);
    assert.deepEqual(events.map((e) => e.position), [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    assert.deepEqual(events.slice(1).map((e) => e.gameTime), [1, 2, 3, 4, 5, 6, 7, 8].map((n) => 28800 + n * 300));
    assert.equal((await runs.current(run)).state.gameTime, 28800 + 2400);
  });

  test("a spectator sees the run but not what the GM keeps to themself, and changes nothing", async () => {
    const { accounts, scopes, runs, run } = await setUp();
    await command(runs, run, key(), { type: "open-session" });
    await command(runs, run, key(), { type: "begin-session" });
    await command(runs, run, key(), { type: "roll", expression: "1d20", visibility: "gm" }, undefined, () => 17);
    await command(runs, run, key(), { type: "roll", expression: "2d6+1", visibility: "open" }, undefined, () => 3);
    await command(runs, run, key(), { type: "correct", note: "The DC was 15", visibility: "gm" });
    const sam = (await accounts.create(`sam-${unique()}@example.test`, ["spectator"])).id;
    await scopes.admitSpectator(run, sam);
    const watching = await scopes.prove(sam, { worldId: run.worldId, campaignId: run.campaignId, runId: run.runId }, "spectator");
    assert.deepEqual((await runs.read(run)).map((e) => e.event.type), ["RunCreated", "SessionOpened", "SessionBegun", "RollMade", "RollMade", "Corrected"]);
    const seen = await runs.read(watching);
    assert.deepEqual(seen.map((e) => [e.position, e.event.type]), [[1, "RunCreated"], [2, "SessionOpened"], [3, "SessionBegun"], [5, "RollMade"]]);
    assert.deepEqual(seen[3]!.event, { type: "RollMade", expression: "2d6+1", dice: [{ sides: 6, rolled: 3, sign: 1 }, { sides: 6, rolled: 3, sign: 1 }], modifier: 1, total: 7, visibility: "open" });
    assert.deepEqual(await runs.current(watching), await runs.current(run));
    assert.deepEqual((await scopes.watching(sam)).map((w) => [w.runId, w.runName]), [[run.runId, "Night at the inn"]]);
    assert.deepEqual(await scopes.watching(run.userId), []);
    await rejects(command(runs, watching, key(), { type: "advance-clock", minutes: 5 }), "forbidden");
    await rejects(runs.snapshot(watching), "forbidden");
  });

  test("a session's end writes a snapshot; rebuilding from nothing or from it gives the stored state", async () => {
    const { runs, run } = await setUp();
    await command(runs, run, key(), { type: "open-session" });
    await command(runs, run, key(), { type: "begin-session" });
    await command(runs, run, key(), { type: "advance-clock", minutes: 90 });
    assert.equal(await runs.snapshot(run), null);
    await command(runs, run, key(), { type: "end-session", summary: "They met the innkeeper." });
    const snap = await runs.snapshot(run);
    assert.deepEqual([snap?.position, snap?.state.status, snap?.state.gameTime], [5, "between-sessions", 28800 + 5400]);
    await command(runs, run, key(), { type: "open-session" });
    await command(runs, run, key(), { type: "begin-session" });
    await command(runs, run, key(), { type: "advance-clock", minutes: 15 });
    const check = await rebuildCheck(runs, run);
    assert.equal(check.same, true);
    assert.equal(check.snapshotAt, 5);
    assert.deepEqual(check.stored, { name: "Night at the inn", status: "in-session", session: 2, gameTime: 28800 + 6300, lobby: { session: 2, open: false, who: {} } });
    assert.deepEqual(check.fromNothing, check.stored);
    assert.deepEqual(check.fromSnapshot, check.stored);
    assert.deepEqual((await runs.snapshot(run, 3)), null);
  });

  test("an ended run's stream is closed; another GM can't reach it", async () => {
    const { accounts, scopes, runs, run, campaign } = await setUp();
    await command(runs, run, key(), { type: "open-session" });
    await command(runs, run, key(), { type: "begin-session" });
    const end = await command(runs, run, key(), { type: "end-run" });
    assert.deepEqual(end.events.map((e) => e.event.type), ["SessionEnded", "RunEnded"]);
    assert.equal((await runs.current(run)).state.status, "ended");
    await rejects(command(runs, run, key(), { type: "advance-clock", minutes: 5 }), "refused", "run-ended");
    assert.equal((await runs.list(campaign))[0]!.state.status, "ended");
    const other = (await accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    await scopes.createWorld(other, `Other ${unique()}`);
    await rejects(scopes.prove(other, { worldId: run.worldId, campaignId: run.campaignId, runId: run.runId }, "gm"), "not-found");
  });
}
