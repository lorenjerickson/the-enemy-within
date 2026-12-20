/**
 * G4 access end to end (task 9) on a fresh PostgreSQL database: the run's GM plays; another GM's run is not found over
 * HTTP and on the socket; a spectator watches (live and in playback) but never sees a hidden roll and can't command;
 * commands while acting as a character are refused; an ended run takes no more; the rebuild matches.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { io, type Socket } from "socket.io-client";
import type { PlaybackFrame, PlaybackStarted, RunUpdate, RunView } from "@wanderlust/contracts";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { rebuildCheck, type RunScope } from "@wanderlust/services";
import { setUp } from "./helpers.ts";

test("G4 on PostgreSQL: the run's GM plays; others watch only as allowed", async () => {
  const db = await freshDatabase();
  const repos = postgresRepositories(db.pool);
  const t = await setUp([], undefined, repos);
  const base = `http://127.0.0.1:${(t.app.getHttpServer().address() as { port: number }).port}`;
  const sockets: Socket[] = [];
  const open = async (token: string) => {
    const s = io(base, { auth: { token }, transports: ["websocket"], reconnection: false });
    sockets.push(s);
    await new Promise<void>((ok, fail) => (s.once("connect", () => ok()), s.once("connect_error", fail)));
    return s;
  };
  let n = 0;
  try {
    const loren = await t.token("email|loren", "loren@example.test");
    await t.call("/me", loren);
    await t.call("/invitations", loren, { method: "POST", json: { name: "Ash", email: "ash@example.test", roles: ["gm"] } });
    await t.call("/invitations", loren, { method: "POST", json: { name: "Sam", email: "sam@example.test", roles: ["spectator"] } });
    const ash = await t.token("email|ash", "ash@example.test");
    const sam = await t.token("email|sam", "sam@example.test");
    const samId = (await t.call("/me", sam)).body.id;
    await t.call("/me", ash);

    const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id;
    const c = (await t.call(`/worlds/${w}/campaigns`, loren, { method: "POST", json: { name: "C" } })).body.id;
    await t.call(`/worlds/${w}/campaigns/${c}/versions`, loren, { method: "POST", json: {} });
    const runs = `/worlds/${w}/campaigns/${c}/runs`;
    const run: RunView = (await t.call(runs, loren, { method: "POST", json: { name: "Night at the inn" } })).body;
    const at = `${runs}/${run.id}`;
    const go = (command: unknown, as = loren, actingAs?: string) =>
      t.call(`${at}/commands`, as, { method: "POST", actingAs, json: { idempotencyKey: `e2e-key-${n++}`, command } });

    const gm = await open(loren);
    const address = { worldId: w, campaignId: c, runId: run.id, since: 1 };
    assert.deepEqual(await gm.emitWithAck("run.join", address), { ok: true });
    const heard: RunUpdate[] = [];
    gm.on("run.update", (u: RunUpdate) => heard.push(u));

    assert.equal((await go({ type: "open-session" })).status, 200);
    assert.equal((await go({ type: "begin-session" })).status, 200);
    assert.equal((await go({ type: "roll", expression: "1d20+2", visibility: "gm" })).status, 200);
    assert.equal((await go({ type: "advance-clock", minutes: 45 })).status, 200);

    // Another GM: not found, over HTTP and on the socket; can't command either.
    assert.equal((await t.call(at, ash)).status, 404);
    assert.equal((await t.call(runs, ash)).status, 404);
    assert.equal((await go({ type: "end-run" }, ash)).status, 404);
    assert.deepEqual(await (await open(ash)).emitWithAck("run.join", address), { ok: false, error: "not-found" });

    // A spectator: only once admitted; sees the run but not the hidden roll; can't command.
    assert.equal((await t.call(at, sam)).status, 404);
    assert.equal((await t.call(`${at}/spectators/${samId}`, loren, { method: "PUT" })).status, 204);
    const seen: RunView = (await t.call(at, sam)).body;
    assert.deepEqual([seen.viewer, seen.position, seen.log.map((e) => e.what.type)], ["spectator", 5, ["clock-advanced", "session-begun", "session-opened", "run-created"]]);
    assert.equal((await go({ type: "end-run" }, sam)).status, 403);
    const watcher = await open(sam);
    assert.deepEqual(await watcher.emitWithAck("run.join", { ...address, since: 4 }), { ok: true });
    const toSam = new Promise<RunUpdate>((ok) => watcher.once("run.update", ok));
    assert.equal((await go({ type: "roll", expression: "2d6", visibility: "gm" })).status, 200);
    const u = await toSam;
    assert.deepEqual(u.kind === "changes" && [u.position, u.added], [6, []]);
    const frames: PlaybackFrame[] = [];
    watcher.on("playback.frame", (f: PlaybackFrame) => frames.push(f));
    const ended = new Promise((ok) => watcher.once("playback.ended", ok));
    const started: PlaybackStarted = await watcher.emitWithAck("playback.start", { worldId: w, campaignId: c, runId: run.id, span: { of: "whole-run" }, pace: "16x" });
    assert.ok(started.ok);
    await ended;
    assert.deepEqual(frames.map((f) => f.entry.what.type), ["run-created", "session-opened", "session-begun", "clock-advanced"]);

    // Acting as a character: refused; an ended run: closed.
    assert.equal((await go({ type: "advance-clock", minutes: 5 }, loren, "some-character")).status, 422);
    assert.equal((await go({ type: "end-run" })).status, 200);
    const late = await go({ type: "advance-clock", minutes: 5 });
    assert.deepEqual([late.status, late.body.reason], [422, "run-ended"]);

    // The GM's socket heard every change, in order; the rebuild matches what's stored.
    for (let i = 0; i < 40 && heard.length < 5; i++) await new Promise((r) => setTimeout(r, 50));
    assert.deepEqual(heard.map((h) => h.kind === "changes" && h.position), [2, 3, 4, 5, 6, 8]);
    const lorenId = (await repos.accounts.byEmail("loren@example.test"))!.id;
    const scope = await repos.scopes.prove(lorenId, { worldId: w, campaignId: c, runId: run.id } as never, "gm") as unknown as RunScope;
    const check = await rebuildCheck(repos.runs, scope);
    assert.deepEqual([check.same, check.snapshotAt, check.stored.status], [true, 8, "ended"]);
  } finally {
    for (const s of sockets) s.close();
    await t.app.close();
    await db.drop();
  }
});
