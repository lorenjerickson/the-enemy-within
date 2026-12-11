import { test } from "node:test";
import assert from "node:assert/strict";
import { wanderlustClient } from "../src/index.ts";

const w = "01938a4e-7c1f-7a3b-9d2e-000000000001", c = "01938a4e-7c1f-7a3b-9d2e-000000000002", i = "01938a4e-7c1f-7a3b-9d2e-000000000003";
const fields = { name: "Lamp", type: "utility", description: "", image: null, value: 10, rarity: "mundane", quality: "common" } as const;
const item = (revision: number, value = 10) => ({ id: i, fields: { ...fields, value }, revision, origin: "world" });

test("drafts: a campaign's items live under its world; saving sends If-Match with the loaded revision", async () => {
  const seen: { url: string; method?: string; headers: Record<string, string> }[] = [];
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async (url: string, init: RequestInit) => {
    seen.push({ url: String(url), method: init.method, headers: init.headers as Record<string, string> });
    return new Response(JSON.stringify(item(2, 12)), { status: 200 });
  }) as typeof fetch });
  const saved = await api.world(w).campaign(c).save(item(1) as never, { value: 12 });
  assert.ok(saved.ok && saved.value.revision === 2);
  assert.deepEqual([seen[0]!.url, seen[0]!.method, seen[0]!.headers["if-match"]], [`http://api/worlds/${w}/campaigns/${c}/items/${i}`, "PATCH", "1"]);
});

test("drafts: a stale save answers the conflict with what's saved now", async () => {
  let n = 0;
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async () =>
    n++ === 0
      ? new Response(JSON.stringify({ error: "conflict", message: "Changed since." }), { status: 409 })
      : new Response(JSON.stringify(item(3, 15)), { status: 200 })) as typeof fetch });
  const r = await api.world(w).save(item(1) as never, { value: 12 });
  assert.ok(!r.ok && "saved" in r && r.error.error === "conflict" && r.saved.fields.value === 15 && r.saved.revision === 3);
});
