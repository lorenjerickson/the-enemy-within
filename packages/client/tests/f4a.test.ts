import { test } from "node:test";
import assert from "node:assert/strict";
import { wanderlustClient } from "../src/index.ts";

const w = "01938a4e-7c1f-7a3b-9d2e-000000000001", c = "01938a4e-7c1f-7a3b-9d2e-000000000002";
const inn = "01938a4e-7c1f-7a3b-9d2e-000000000007", ground = "01938a4e-7c1f-7a3b-9d2e-000000000008", cellar = "01938a4e-7c1f-7a3b-9d2e-000000000009";
const level = (id: string, name: string, position: number) => ({
  id, revision: 1, origin: "world", mapUrl: null,
  fields: { name, description: "", location: inn, position, perspective: "overhead", figureHeight: 6, map: null, pixelsPerFoot: null, background: "#1f2937", illumination: 1 },
});

function recording(answers: { status: number; body: unknown }[]) {
  const seen: { url: string; method?: string; body?: string; ifMatch?: string }[] = [];
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async (url: string, init: RequestInit) => {
    seen.push({ url: String(url).replace("http://api", ""), method: init.method, body: init.body as string | undefined, ifMatch: (init.headers as Record<string, string>)["if-match"] });
    const x = answers.shift()!;
    return x.status === 204 ? new Response(null, { status: 204 }) : new Response(JSON.stringify(x.body), { status: x.status });
  }) as typeof fetch });
  return { api, seen };
}

test("a new level goes below another; it's sent with where it goes and reads back with its position", async () => {
  const { api, seen } = recording([{ status: 201, body: level(cellar, "Cellar", 0) }]);
  const got = await api.world(w).levels.add({ name: "Cellar", location: inn }, { next: ground, side: "below" });
  assert.ok(got.ok && got.value.fields.position === 0);
  assert.deepEqual([seen[0]!.method, seen[0]!.url, JSON.parse(seen[0]!.body!).place], ["POST", `/worlds/${w}/levels`, { next: ground, side: "below" }]);
});

test("setting a campaign level's scale sends it at its revision; a conflict answers what's saved now", async () => {
  const saved = { ...level(ground, "Ground floor", 1), revision: 4 };
  const { api, seen } = recording([{ status: 409, body: { error: "conflict", message: "Someone saved first." } }, { status: 200, body: saved }]);
  const r = await api.world(w).campaign(c).levels.save(level(ground, "Ground floor", 1) as never, { pixelsPerFoot: 14 });
  assert.ok(!r.ok && "saved" in r && r.saved.revision === 4);
  assert.deepEqual([seen[0]!.method, seen[0]!.url, seen[0]!.ifMatch, JSON.parse(seen[0]!.body!).fields], ["PATCH", `/worlds/${w}/campaigns/${c}/levels/${ground}`, "1", { pixelsPerFoot: 14 }]);
});

test("a location reads with its levels; removing one names its revision", async () => {
  const loc = { id: inn, revision: 2, origin: "world", fields: { name: "The Sleeping Dog", description: "", parent: null }, levels: [{ id: cellar, name: "Cellar" }, { id: ground, name: "Ground floor" }] };
  const { api, seen } = recording([{ status: 200, body: loc }, { status: 204, body: null }]);
  const got = await api.world(w).locations.get(inn);
  assert.ok(got.ok && got.value.levels.map((l) => l.name).join() === "Cellar,Ground floor");
  await api.world(w).locations.remove(loc as never);
  assert.deepEqual([seen[1]!.method, seen[1]!.url, seen[1]!.ifMatch], ["DELETE", `/worlds/${w}/locations/${inn}`, "2"]);
});

test("F4b: a wall is broken at a point, sent at its revision, and answers both pieces; a level's structures are listed", async () => {
  const piece = (id: string, a: { x: number; y: number }, b: { x: number; y: number }) => ({
    id, revision: 2, origin: "world", leadsToName: null, linkBack: false,
    fields: { kind: "wall", level: ground, a, b, name: "", open: false, locked: false, lockDc: 15, leadsTo: null, blocksMovement: true, blocksSight: true, blocksLight: true, opens: false },
  });
  const wall = piece(inn, { x: 0, y: 0 }, { x: 20, y: 0 });
  const { api, seen } = recording([
    { status: 201, body: { kept: piece(inn, { x: 0, y: 0 }, { x: 12, y: 0 }), made: piece(cellar, { x: 12, y: 0 }, { x: 20, y: 0 }) } },
    { status: 200, body: [wall] },
  ]);
  const r = await api.world(w).structures.breakAt(wall as never, { x: 12, y: 1 });
  assert.ok(r.ok && r.value.made.fields.a.x === 12);
  assert.deepEqual([seen[0]!.method, seen[0]!.url, seen[0]!.ifMatch, JSON.parse(seen[0]!.body!)], ["POST", `/worlds/${w}/structures/${inn}/break`, "2", { at: { x: 12, y: 1 } }]);
  const listed = await api.world(w).structures.list(ground);
  assert.ok(listed.ok && listed.value.length === 1);
  assert.equal(seen[1]!.url, `/worlds/${w}/levels/${ground}/structures`);
});

test("F4c: a campaign's light switched off at its revision; a conflict answers what's saved; map effects have their own address", async () => {
  const light = (revision: number, on: boolean) => ({
    id: cellar, revision, origin: "changed-here",
    fields: { level: ground, kind: "point", at: { x: 1, y: 2 }, radius: 20, angle: 0, spread: 60, falloff: 8, colour: "#ffd27f", flicker: false, on, name: "" },
  });
  const { api, seen } = recording([
    { status: 409, body: { error: "conflict", message: "Changed elsewhere." } },
    { status: 200, body: light(5, true) },
    { status: 200, body: [] },
  ]);
  const r = await api.world(w).campaign(c).lights.save(light(4, true) as never, { on: false });
  assert.ok(!r.ok && "saved" in r && r.saved.revision === 5);
  assert.deepEqual([seen[0]!.method, seen[0]!.url, seen[0]!.ifMatch, JSON.parse(seen[0]!.body!)], ["PATCH", `/worlds/${w}/campaigns/${c}/lights/${cellar}`, "4", { fields: { on: false } }]);
  await api.world(w).mapEffects.list(ground);
  assert.equal(seen[2]!.url, `/worlds/${w}/levels/${ground}/map-effects`);
});

test("F4d: a level's ambient sounds, sounds, notes and controls have their own addresses", async () => {
  const { api, seen } = recording([{ status: 200, body: [] }, { status: 200, body: [] }, { status: 200, body: [] }, { status: 200, body: [] }]);
  for (const part of ["ambient", "sounds", "notes", "controls"] as const) await api.world(w)[part].list(ground);
  assert.deepEqual(seen.map((x) => x.url), ["ambient", "sounds", "notes", "controls"].map((p) => `/worlds/${w}/levels/${ground}/${p}`));
});
