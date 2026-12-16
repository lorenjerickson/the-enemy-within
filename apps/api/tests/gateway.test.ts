/** The drafts gateway over real sockets: signed in like a request, joined only by the owning GM, told of commits. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { io, type Socket } from "socket.io-client";
import type { DraftsChanged, DraftsJoined } from "@wanderlust/contracts";
import { Outbox } from "../src/mail/mailer.ts";
import { setUp } from "./helpers.ts";

const lamp = { name: "Lamp", type: "utility", description: "", image: null, value: 10, rarity: "mundane", quality: "common" };

async function open(base: string, token: string | undefined) {
  const s = io(base, { auth: token ? { token } : {}, transports: ["websocket"], reconnection: false });
  await new Promise<void>((ok, fail) => {
    s.once("connect", () => ok());
    s.once("connect_error", fail);
  });
  return s;
}
const join = (s: Socket, scope: unknown) => s.timeout(2000).emitWithAck("drafts.join", scope) as Promise<DraftsJoined>;
const next = (s: Socket) => new Promise<DraftsChanged>((ok) => s.once("drafts.changed", ok));

test("the gateway: a bad token is dropped; only the owning GM joins; a committed change reaches the room", async () => {
  const t = await setUp([], new Outbox());
  const base = `http://127.0.0.1:${(t.app.getHttpServer().address() as { port: number }).port}`;
  const sockets: Socket[] = [];
  try {
    const loren = await t.token("email|loren", "loren@example.test");
    await t.call("/me", loren);
    const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id;
    await t.repos.accounts.create("ash@example.test", ["gm"]);
    const ash = await t.token("email|ash", "ash@example.test");

    await assert.rejects(open(base, "not-a-token"), /unauthenticated/, "a bad token isn't accepted");

    const mine = await open(base, loren);
    const theirs = await open(base, ash);
    sockets.push(mine, theirs);
    assert.deepEqual(await join(mine, { worldId: w, campaignId: null }), { ok: true });
    assert.deepEqual(await join(theirs, { worldId: w, campaignId: null }), { ok: false, error: "not-found" });
    let leaked = false;
    theirs.on("drafts.changed", () => (leaked = true));

    const heard = next(mine);
    const made = (await t.call(`/worlds/${w}/items`, loren, { method: "POST", json: { fields: lamp } })).body;
    const change = await heard;
    assert.deepEqual([change.ref.id, change.ref.revision, change.ref.scope, change.removed], [made.id, 1, { worldId: w, campaignId: null }, false]);

    await t.call(`/worlds/${w}/versions`, loren, { method: "POST" });
    const c = (await t.call(`/worlds/${w}/campaigns`, loren, { method: "POST", json: { name: "C" } })).body.id;
    assert.deepEqual(await join(mine, { worldId: w, campaignId: c }), { ok: true }, "joining a campaign leaves the world's room");
    const inCampaign = next(mine);
    await t.call(`/worlds/${w}/items/${made.id}`, loren, { method: "PATCH", json: { fields: { value: 12 } }, ifMatch: 1 });
    await t.call(`/worlds/${w}/campaigns/${c}/items/${made.id}`, loren, { method: "PATCH", json: { fields: { value: 15 } }, ifMatch: 0 });
    const got = await inCampaign;
    assert.deepEqual([got.ref.scope.campaignId, got.ref.revision], [c, 1], "the world's change didn't reach the campaign's room");
    assert.equal(leaked, false);
  } finally {
    for (const s of sockets) s.close();
    await t.app.close();
  }
});

test("the client's live watch rejoins after a dropped connection and hears changes again", async () => {
  const { live } = await import("@wanderlust/client");
  const { DraftsGateway } = await import("../src/drafts.gateway.ts");
  const t = await setUp([], new Outbox());
  const base = `http://127.0.0.1:${(t.app.getHttpServer().address() as { port: number }).port}`;
  let stop = () => {};
  let conn: ReturnType<typeof live> | undefined;
  try {
    const loren = await t.token("email|loren", "loren@example.test");
    await t.call("/me", loren);
    const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id;
    const heard: DraftsChanged[] = [];
    conn = live({ baseUrl: base, token: async () => loren });
    stop = conn.watch({ worldId: w, campaignId: null }, (c: DraftsChanged) => heard.push(c));
    const until = async (ok: () => boolean) => {
      for (let n = 0; n < 100 && !ok(); n++) await new Promise((r) => setTimeout(r, 50));
      assert.ok(ok());
    };
    const gateway = t.app.get(DraftsGateway);
    await until(() => gateway.server.sockets.adapter.rooms.has(`drafts:${w}:-`));
    await t.call(`/worlds/${w}/items`, loren, { method: "POST", json: { fields: lamp } });
    await until(() => heard.length === 1);
    for (const s of gateway.server.sockets.sockets.values()) s.conn.close(); // the transport drops, as a network would
    await until(() => !gateway.server.sockets.adapter.rooms.has(`drafts:${w}:-`));
    await until(() => gateway.server.sockets.adapter.rooms.has(`drafts:${w}:-`));
    await t.call(`/worlds/${w}/items`, loren, { method: "POST", json: { fields: { ...lamp, name: "Second lamp" } } });
    await until(() => heard.length === 2);
  } finally {
    stop();
    conn?.close();
    await t.app.close();
  }
});

test("U2: the gateway answers a ping at once with its time, and the client measures the round trip", async () => {
  const { live } = await import("@wanderlust/client");
  const t = await setUp([], new Outbox());
  const base = `http://127.0.0.1:${(t.app.getHttpServer().address() as { port: number }).port}`;
  const token = await t.token("email|loren", "loren@example.test");
  const raw = await open(base, token);
  const conn = live({ baseUrl: base, token: async () => token });
  try {
    const before = Date.now();
    const pong = (await raw.timeout(2000).emitWithAck("live.ping", { sent: 1234 })) as { sent: number; at: number };
    assert.equal(pong.sent, 1234, "the screen's own time comes back");
    assert.ok(pong.at >= before && pong.at <= Date.now(), "with the gateway's time");

    const states: string[] = [];
    const stop = conn.onState((s) => states.push(s));
    await new Promise<void>((ok) => { const wait = () => (states.includes("connected") ? ok() : setTimeout(wait, 20)); wait(); });
    const ms = await conn.ping();
    assert.equal(typeof ms, "number");
    assert.ok(ms! >= 0 && ms! < 2000, `a round trip in ms (${ms})`);
    stop();
    conn.close();
    assert.equal(await conn.ping(), null, "no connection, no answer");
  } finally {
    raw.close();
    conn.close();
    await t.app.close();
  }
});
