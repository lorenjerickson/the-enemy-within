/** G4's API on in-memory stores: runs, commands through the queue, views per viewer, the run room and playback. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { io, type Socket } from "socket.io-client";
import type { PlaybackEnded, PlaybackFrame, PlaybackStarted, RunJoined, RunUpdate, RunView } from "@wanderlust/contracts";
import { Outbox } from "../src/mail/mailer.ts";
import { RunQueue } from "../src/runs.queue.ts";
import { setUp } from "./helpers.ts";

async function open(base: string, token: string) {
  const s = io(base, { auth: { token }, transports: ["websocket"], reconnection: false });
  await new Promise<void>((ok, fail) => (s.once("connect", () => ok()), s.once("connect_error", fail)));
  return s;
}
const next = <T>(s: Socket, event: string) => new Promise<T>((ok) => s.once(event, ok));
let n = 0;
const key = () => `key-${Date.now()}-${n++}`;

async function world() {
  const t = await setUp([], new Outbox(), undefined, undefined, { cap: 50, perPerson: 50 });
  const base = `http://127.0.0.1:${(t.app.getHttpServer().address() as { port: number }).port}`;
  const loren = await t.token("email|loren", "loren@example.test");
  await t.call("/me", loren);
  const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id;
  const c = (await t.call(`/worlds/${w}/campaigns`, loren, { method: "POST", json: { name: "The Enemy Within" } })).body.id;
  await t.call(`/worlds/${w}/campaigns/${c}/versions`, loren, { method: "POST", json: {} });
  const runs = `/worlds/${w}/campaigns/${c}/runs`;
  const made = await t.call(runs, loren, { method: "POST", json: { name: "Night at the inn" } });
  const run: RunView = made.body;
  const go = (command: unknown, k = key(), as = loren) => t.call(`${runs}/${run.id}/commands`, as, { method: "POST", json: { idempotencyKey: k, command } });
  return { ...t, base, loren, w, c, runs, run, made, go };
}

test("a run: made, listed, commanded, viewed; a key twice records once; refusals in the page's words", async () => {
  const t = await world();
  try {
    assert.equal(t.made.status, 201);
    assert.deepEqual([t.run.name, t.run.viewer, t.run.position, t.run.state], ["Night at the inn", "gm", 1, { status: "not-started", session: 0, gameTime: 28800 }]);
    assert.deepEqual(t.run.log.map((e) => [e.what.type, e.by]), [["run-created", "loren"]]);
    const k = key();
    const early = await t.go({ type: "begin-session" });
    assert.deepEqual([early.status, early.body.message], [422, "Start a new session first: the players gather in its lobby."], "F6P2: play begins from a lobby");
    await t.go({ type: "open-session" });
    assert.deepEqual((await t.go({ type: "begin-session" }, k)).body, { position: 3, events: 1, repeated: false });
    assert.deepEqual((await t.go({ type: "begin-session" }, k)).body, { position: 3, events: 1, repeated: true });
    const again = await t.go({ type: "begin-session" });
    assert.deepEqual([again.status, again.body.reason, again.body.message], [422, "session-in-progress", "A session is already in progress."]);
    const bad = await t.go({ type: "roll", expression: "lots", visibility: "open" });
    assert.deepEqual([bad.status, bad.body.message], [422, "That's not a dice expression (try 2d6+1)."]);
    assert.equal((await t.go({ type: "warp" })).status, 400);
    await t.go({ type: "advance-clock", minutes: 30 });
    await t.go({ type: "roll", expression: "2d6+1", visibility: "gm" });
    const view: RunView = (await t.call(`${t.runs}/${t.run.id}`, t.loren)).body;
    assert.deepEqual([view.position, view.state], [5, { status: "in-session", session: 1, gameTime: 30600, lobby: { session: 1, open: false, who: [] } }]);
    assert.deepEqual(view.log.map((e) => e.what.type), ["rolled", "clock-advanced", "session-begun", "session-opened", "run-created"]);
    assert.equal(view.log[0]!.visibility, "gm");
    const cards = (await t.call(t.runs, t.loren)).body;
    assert.deepEqual(cards, [{ id: t.run.id, name: "Night at the inn", state: view.state, image: null }]);
    const acting = await t.call(`${t.runs}/${t.run.id}/commands`, t.loren, { method: "POST", actingAs: "x", json: { idempotencyKey: key(), command: { type: "end-run" } } });
    assert.equal(acting.status, 422);
  } finally {
    await t.app.close();
  }
});

test("a spectator sees the run, never a hidden roll or who gave a command, and can't command it", async () => {
  const t = await world();
  try {
    await t.go({ type: "open-session" });
    await t.go({ type: "begin-session" });
    await t.go({ type: "roll", expression: "1d20", visibility: "gm" });
    await t.go({ type: "correct", note: "The bridge was out.", visibility: "open" });
    const sam = (await t.repos.accounts.create("sam@example.test", ["spectator"])).id;
    const run = await t.repos.scopes.prove((await t.repos.accounts.byEmail("loren@example.test"))!.id, { worldId: t.w, campaignId: t.c, runId: t.run.id } as never, "gm");
    await t.repos.scopes.admitSpectator(run as never, sam);
    const samToken = await t.token("email|sam", "sam@example.test");
    const seen: RunView = (await t.call(`${t.runs}/${t.run.id}`, samToken)).body;
    assert.deepEqual([seen.viewer, seen.position], ["spectator", 5]);
    assert.deepEqual(seen.log.map((e) => [e.what.type, e.by]), [["corrected", null], ["session-begun", null], ["session-opened", null], ["run-created", null]]);
    assert.equal((await t.go({ type: "end-run" }, key(), samToken)).status, 403);
    assert.equal((await t.call(t.runs, samToken)).status, 403);
    await t.repos.accounts.create("ash@example.test", ["gm"]);
    assert.equal((await t.call(`${t.runs}/${t.run.id}`, await t.token("email|ash", "ash@example.test"))).status, 404);
  } finally {
    await t.app.close();
  }
});

test("the run room: updates after each commit, filtered per viewer; a late join gets what it missed", async () => {
  const t = await world();
  const sockets: Socket[] = [];
  try {
    const sam = (await t.repos.accounts.create("sam@example.test", ["spectator"])).id;
    const gmScope = await t.repos.scopes.prove((await t.repos.accounts.byEmail("loren@example.test"))!.id, { worldId: t.w, campaignId: t.c, runId: t.run.id } as never, "gm");
    await t.repos.scopes.admitSpectator(gmScope as never, sam);
    const gm = await open(t.base, t.loren);
    const watcher = await open(t.base, await t.token("email|sam", "sam@example.test"));
    const ash = await t.repos.accounts.create("ash@example.test", ["gm"]);
    const stranger = await open(t.base, await t.token("email|ash", ash.email));
    sockets.push(gm, watcher, stranger);
    const address = { worldId: t.w, campaignId: t.c, runId: t.run.id, since: 1 };
    assert.deepEqual(await gm.emitWithAck("run.join", address), { ok: true } satisfies RunJoined);
    assert.deepEqual(await watcher.emitWithAck("run.join", address), { ok: true });
    assert.deepEqual(await stranger.emitWithAck("run.join", address), { ok: false, error: "not-found" });

    const toGmOpen = next<RunUpdate>(gm, "run.update");
    await t.go({ type: "open-session" });
    await toGmOpen;
    const toGm = next<RunUpdate>(gm, "run.update"), toSam = next<RunUpdate>(watcher, "run.update");
    await t.go({ type: "begin-session" });
    const [a, b] = await Promise.all([toGm, toSam]);
    assert.deepEqual([a.kind, a.kind === "changes" && a.position, a.kind === "changes" && a.state.status], ["changes", 3, "in-session"]);
    assert.deepEqual(b.kind === "changes" && b.added.map((e) => [e.what.type, e.by]), [["session-begun", null]]);

    const gmRoll = next<RunUpdate>(gm, "run.update"), samRoll = next<RunUpdate>(watcher, "run.update");
    await t.go({ type: "roll", expression: "1d20", visibility: "gm" });
    const [r1, r2] = await Promise.all([gmRoll, samRoll]);
    assert.equal(r1.kind === "changes" && r1.added[0]!.what.type, "rolled");
    assert.deepEqual(r2.kind === "changes" && [r2.position, r2.added], [4, []], "the spectator moves on, but sees no hidden roll");

    const late = await open(t.base, t.loren);
    sockets.push(late);
    const missed = next<RunUpdate>(late, "run.update");
    await late.emitWithAck("run.join", { ...address, since: 1 });
    const m = await missed;
    assert.deepEqual(m.kind === "changes" && [m.position, m.added.map((e) => e.position)], [4, [4, 3, 2]]);
  } finally {
    for (const s of sockets) s.close();
    await t.app.close();
  }
});

test("playback: a session replays frame by frame, a step at a time or at speed, filtered per viewer", async () => {
  const t = await world();
  const sockets: Socket[] = [];
  try {
    await t.go({ type: "open-session" });
    await t.go({ type: "begin-session" });
    await t.go({ type: "advance-clock", minutes: 60 });
    await t.go({ type: "roll", expression: "1d20", visibility: "gm" });
    await t.go({ type: "end-session", summary: "Quiet night." });
    await t.go({ type: "open-session" });
    await t.go({ type: "begin-session" });
    const gm = await open(t.base, t.loren);
    sockets.push(gm);
    const at = { worldId: t.w, campaignId: t.c, runId: t.run.id };

    const frames: PlaybackFrame[] = [];
    gm.on("playback.frame", (f: PlaybackFrame) => frames.push(f));
    const started: PlaybackStarted = await gm.emitWithAck("playback.start", { ...at, span: { of: "session", session: 1 }, pace: "step" });
    assert.ok(started.ok);
    assert.deepEqual([started.total, started.state.status], [4, "not-started"]);
    await new Promise((ok) => setTimeout(ok, 50));
    assert.equal(frames.length, 1, "at step pace only the first frame comes until asked");
    await gm.emitWithAck("playback.control", { playbackId: started.playbackId, action: "step" });
    await gm.emitWithAck("playback.control", { playbackId: started.playbackId, action: "pace", pace: "16x" });
    const ended = await next<PlaybackEnded>(gm, "playback.ended");
    assert.deepEqual(ended, { playbackId: started.playbackId, reason: "finished" });
    assert.deepEqual(frames.map((f) => [f.index, f.entry.what.type, f.state.status]), [
      [1, "session-begun", "in-session"], [2, "clock-advanced", "in-session"], [3, "rolled", "in-session"], [4, "session-ended", "between-sessions"],
    ]);

    const sam = (await t.repos.accounts.create("sam@example.test", ["spectator"])).id;
    const gmScope = await t.repos.scopes.prove((await t.repos.accounts.byEmail("loren@example.test"))!.id, { ...at } as never, "gm");
    await t.repos.scopes.admitSpectator(gmScope as never, sam);
    const watcher = await open(t.base, await t.token("email|sam", "sam@example.test"));
    sockets.push(watcher);
    const seen: PlaybackFrame[] = [];
    watcher.on("playback.frame", (f: PlaybackFrame) => seen.push(f));
    const s2: PlaybackStarted = await watcher.emitWithAck("playback.start", { ...at, span: { of: "whole-run" }, pace: "16x" });
    await next(watcher, "playback.ended");
    assert.ok(s2.ok);
    assert.deepEqual(seen.map((f) => f.entry.what.type), ["run-created", "session-opened", "session-begun", "clock-advanced", "session-ended", "session-opened", "session-begun"]);
    const none: PlaybackStarted = await gm.emitWithAck("playback.start", { ...at, span: { of: "session", session: 9 }, pace: "4x" });
    assert.deepEqual(none, { ok: false, error: "nothing-to-play" });
  } finally {
    for (const s of sockets) s.close();
    await t.app.close();
  }
});

test("the queue: one run's commands in order, refused at once past its cap, timings kept", async () => {
  const q = new RunQueue({ cap: 2, perPerson: 100, perMs: 1000, budgetMs: 5 }, () => {});
  const order: number[] = [];
  const slow = (i: number) => () => new Promise<number>((ok) => setTimeout(() => (order.push(i), ok(i)), 10));
  const a = q.run("r", "u", "x", slow(1)), b = q.run("r", "u", "x", slow(2));
  await assert.rejects(q.run("r", "u", "x", slow(3)), (e: any) => e.reason === "busy");
  const other = q.run("s", "u", "x", slow(4));
  assert.deepEqual(await Promise.all([a, b, other]), [1, 2, 4]);
  assert.deepEqual(order.filter((i) => i < 4), [1, 2]);
  const m = q.of("r");
  assert.deepEqual([m.handled, m.busy, m.waiting, m.overBudget], [2, 1, 0, 2]);
  const rate = new RunQueue({ cap: 10, perPerson: 1, perMs: 60_000, budgetMs: 50 }, () => {});
  await rate.run("r", "u", "x", async () => 1);
  await assert.rejects(rate.run("r", "u", "x", async () => 2), (e: any) => e.reason === "busy");
  assert.equal(await rate.run("r", "v", "x", async () => 3), 3);
});

test("the client watching a run: a dropped connection rejoins from the position it shows and catches up", async () => {
  const { live } = await import("@wanderlust/client");
  const { RunsGateway } = await import("../src/runs.gateway.ts");
  const t = await world();
  const conn = live({ baseUrl: t.base, token: async () => t.loren });
  let shown = t.run.position;
  const added: number[] = [];
  const connection: boolean[] = [];
  const stop = conn.watchRun({ worldId: t.w, campaignId: t.c, runId: t.run.id }, () => shown, (u) => {
    if (u.kind !== "changes") return;
    added.push(...u.added.map((e) => e.position));
    shown = u.position;
  }, undefined, (up) => connection.push(up));
  const until = async (ok: () => boolean) => {
    for (let i = 0; i < 100 && !ok(); i++) await new Promise((r) => setTimeout(r, 50));
    assert.ok(ok());
  };
  try {
    const gateway = t.app.get(RunsGateway);
    const inRoom = () => !!gateway.server.sockets.adapter.rooms.get(`run:${t.run.id}`)?.size;
    await until(inRoom);
    await t.go({ type: "open-session" });
    await t.go({ type: "begin-session" });
    await until(() => shown === 3);
    for (const s of gateway.server.sockets.sockets.values()) s.conn.close();
    await until(() => !inRoom());
    await t.go({ type: "advance-clock", minutes: 10 }); // while it's away
    await until(inRoom);
    await until(() => shown === 4);
    await t.go({ type: "advance-clock", minutes: 10 });
    await until(() => shown === 5);
    assert.deepEqual(added, [2, 3, 4, 5]);
    assert.deepEqual(connection, [true, false, true]);
  } finally {
    stop();
    conn.close();
    await t.app.close();
  }
});

test("letting someone watch tells their open screens at once, once", async () => {
  const t = await world();
  const sockets: Socket[] = [];
  try {
    const sam = (await t.repos.accounts.create("sam@example.test", ["spectator"])).id;
    const watcher = await open(t.base, await t.token("email|sam", "sam@example.test"));
    sockets.push(watcher);
    const told: unknown[] = [];
    watcher.on("run.invited", (i: unknown) => told.push(i));
    await new Promise((r) => setTimeout(r, 100));
    assert.equal((await t.call(`${t.runs}/${t.run.id}/spectators/${sam}`, t.loren, { method: "PUT" })).status, 204);
    assert.equal((await t.call(`${t.runs}/${t.run.id}/spectators/${sam}`, t.loren, { method: "PUT" })).status, 204);
    for (let i = 0; i < 20 && !told.length; i++) await new Promise((r) => setTimeout(r, 50));
    await new Promise((r) => setTimeout(r, 100));
    assert.deepEqual(told, [{ worldId: t.w, campaignId: t.c, runId: t.run.id, runName: "Night at the inn", by: "Your GM" }], "once, though admitted twice; Loren has no name set here");
    assert.equal((await t.call("/me", await t.token("email|sam", "sam@example.test"))).body.watching[0].status, "not-started");
  } finally {
    for (const s of sockets) s.close();
    await t.app.close();
  }
});
