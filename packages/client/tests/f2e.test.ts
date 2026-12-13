import { test } from "node:test";
import assert from "node:assert/strict";
import { wanderlustClient } from "../src/index.ts";

const w = "01938a4e-7c1f-7a3b-9d2e-000000000001", c = "01938a4e-7c1f-7a3b-9d2e-000000000002";
const p = "01938a4e-7c1f-7a3b-9d2e-000000000007", cop = "01938a4e-7c1f-7a3b-9d2e-000000000008", det = "01938a4e-7c1f-7a3b-9d2e-000000000009";
const law = { id: p, fields: { name: "Law Enforcement", description: "" }, revision: 1, origin: "world", card: "Ranks: Beat Cop." };
const detective = { id: det, fields: { name: "Detective", description: "", profession: p, follows: [cop], modifiers: [{ target: "attribute:intellect", value: "+1" }], startsWith: [], actions: [] }, revision: 2, origin: "changed-here", card: "+1 Intellect." };

function recording(answers: { status: number; body: unknown }[]) {
  const seen: { url: string; method?: string; body?: string; ifMatch?: string }[] = [];
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async (url: string, init: RequestInit) => {
    seen.push({ url: String(url).replace("http://api", ""), method: init.method, body: init.body as string | undefined, ifMatch: (init.headers as Record<string, string>)["if-match"] });
    const x = answers.shift()!;
    return x.status === 204 ? new Response(null, { status: 204 }) : new Response(JSON.stringify(x.body), { status: x.status });
  }) as typeof fetch });
  return { api, seen };
}

test("a new profession is sent with its first rank, and reads back with its card", async () => {
  const { api, seen } = recording([{ status: 201, body: law }]);
  const got = await api.world(w).professions.add({ name: "Law Enforcement", description: "" }, "Beat Cop");
  assert.ok(got.ok && got.value.card === "Ranks: Beat Cop.");
  assert.deepEqual([seen[0]!.method, seen[0]!.url, JSON.parse(seen[0]!.body!).firstRank], ["POST", `/worlds/${w}/professions`, "Beat Cop"]);
});

test("moving a campaign's rank sends what it follows at its revision; revert goes back to the world's", async () => {
  const { api, seen } = recording([{ status: 200, body: detective }, { status: 200, body: { ...detective, origin: "world", revision: 3 } }]);
  const ranks = api.world(w).campaign(c).ranks;
  const moved = await ranks.save({ ...detective, origin: "world", revision: 0 } as never, { follows: [cop] });
  assert.ok(moved.ok && moved.value.origin === "changed-here");
  assert.deepEqual([seen[0]!.method, seen[0]!.url, seen[0]!.ifMatch], ["PATCH", `/worlds/${w}/campaigns/${c}/ranks/${det}`, "0"]);
  const back = await ranks.revert(detective as never);
  assert.ok(back.ok && back.value.origin === "world");
  assert.deepEqual([seen[1]!.method, seen[1]!.url], ["DELETE", `/worlds/${w}/campaigns/${c}/ranks/${det}/overlay`]);
});
