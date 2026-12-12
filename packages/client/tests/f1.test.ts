import { test } from "node:test";
import assert from "node:assert/strict";
import { wanderlustClient } from "../src/index.ts";

const w = "01938a4e-7c1f-7a3b-9d2e-000000000001", c = "01938a4e-7c1f-7a3b-9d2e-000000000002", r = "01938a4e-7c1f-7a3b-9d2e-000000000003";

function recording(answer: unknown, status = 200) {
  const seen: { url: string; method?: string; body?: string }[] = [];
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async (url: string, init: RequestInit) => {
    seen.push({ url: String(url), method: init.method, body: init.body as string | undefined });
    return status === 204 ? new Response(null, { status }) : new Response(JSON.stringify(answer), { status });
  }) as typeof fetch });
  return { api, seen };
}

test("a campaign's versions: publishing sends the note; the answer is typed", async () => {
  const { api, seen } = recording({ id: r, number: 2, publishedAt: "2026-12-12T10:00:00.000Z", note: "Session zero", worldVersion: 1 });
  const v = await api.world(w).campaign(c).publish("Session zero");
  assert.ok(v.ok && v.value.worldVersion === 1);
  assert.deepEqual([seen[0]!.url, seen[0]!.method, JSON.parse(seen[0]!.body!)], [`http://api/worlds/${w}/campaigns/${c}/versions`, "POST", { note: "Session zero" }]);
});

test("updating a run: the preview asks for the version, the update posts it", async () => {
  const preview = { from: 1, to: 2, changes: [{ kind: "item", id: r, name: "Map", change: "added", fields: [] }], conflicts: [] };
  const { api, seen } = recording(preview);
  const p = await api.world(w).campaign(c).run(r).previewUpdate(2);
  assert.ok(p.ok && p.value.changes[0]!.name === "Map");
  await api.world(w).campaign(c).run(r).update(2);
  assert.deepEqual(seen.map((s) => [s.method, s.url.replace("http://api", "")]), [
    ["GET", `/worlds/${w}/campaigns/${c}/runs/${r}/rebase-preview?to=2`], ["POST", `/worlds/${w}/campaigns/${c}/runs/${r}/rebase`]]);
});

test("renaming and saying what was opened answer nothing on success", async () => {
  const { api, seen } = recording(null, 204);
  assert.deepEqual(await api.world(w).rename("Valdris"), { ok: true, value: undefined });
  assert.deepEqual(await api.opened({ worldId: w, campaignId: c, runId: null }), { ok: true, value: undefined });
  assert.deepEqual(seen.map((s) => [s.method, s.url.replace("http://api", "")]), [["PUT", `/worlds/${w}/name`], ["PUT", "/me/opened"]]);
});

test("the dashboard is checked against its contract", async () => {
  const { api } = recording({ worlds: [{ id: w, name: "Valdris", lastOpened: true, campaigns: [] }] });
  const d = await api.dashboard();
  assert.ok(d.ok && d.value.worlds[0]!.lastOpened);
  const bad = await recording({ worlds: [{ id: "nope" }] }).api.dashboard();
  assert.ok(!bad.ok && bad.error.error === "server");
});
