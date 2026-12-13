import { test } from "node:test";
import assert from "node:assert/strict";
import { NEW_CREATURE } from "@wanderlust/contracts";
import { wanderlustClient } from "../src/index.ts";

const w = "01938a4e-7c1f-7a3b-9d2e-000000000001", c = "01938a4e-7c1f-7a3b-9d2e-000000000002", r = "01938a4e-7c1f-7a3b-9d2e-000000000005";
const club = "01938a4e-7c1f-7a3b-9d2e-000000000006";
const rat = { id: r, fields: { ...NEW_CREATURE, name: "Rat", equipment: { "main hand": club } }, revision: 1, origin: "campaign", card: "Humanoid, 1.8 m. Health 1d8. Walks 5 ft/s, runs 10 ft/s." };

function recording(answers: { status: number; body: unknown }[]) {
  const seen: { url: string; method?: string; body?: string; ifMatch?: string }[] = [];
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async (url: string, init: RequestInit) => {
    seen.push({ url: String(url).replace("http://api", ""), method: init.method, body: init.body as string | undefined, ifMatch: (init.headers as Record<string, string>)["if-match"] });
    const x = answers.shift()!;
    return x.status === 204 ? new Response(null, { status: 204 }) : new Response(JSON.stringify(x.body), { status: x.status });
  }) as typeof fetch });
  return { api, seen };
}

test("a campaign's creatures: listed with their cards and equipment, typed", async () => {
  const { api, seen } = recording([{ status: 200, body: [rat] }]);
  const got = await api.world(w).campaign(c).creatures.list();
  assert.ok(got.ok && got.value[0]!.fields.equipment["main hand"] === club && got.value[0]!.origin === "campaign");
  assert.deepEqual([seen[0]!.method, seen[0]!.url], ["GET", `/worlds/${w}/campaigns/${c}/creatures`]);
});

test("saving names the revision loaded; a conflict carries what's saved now; revert drops the campaign's change", async () => {
  const { api, seen } = recording([
    { status: 409, body: { error: "conflict", message: "Someone else saved a newer revision first." } },
    { status: 200, body: { ...rat, revision: 2 } },
    { status: 200, body: rat },
  ]);
  const saved = await api.world(w).campaign(c).creatures.save(rat as never, { health: "2d6" });
  assert.ok(!saved.ok && "saved" in saved && saved.saved.revision === 2);
  assert.deepEqual([seen[0]!.method, seen[0]!.url, seen[0]!.ifMatch, JSON.parse(seen[0]!.body!)], ["PATCH", `/worlds/${w}/campaigns/${c}/creatures/${r}`, "1", { fields: { health: "2d6" } }]);
  assert.ok((await api.world(w).campaign(c).creatures.revert(rat as never)).ok);
  assert.deepEqual([seen[2]!.method, seen[2]!.url], ["DELETE", `/worlds/${w}/campaigns/${c}/creatures/${r}/overlay`]);
});
