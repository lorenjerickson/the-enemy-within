import { test } from "node:test";
import assert from "node:assert/strict";
import { wanderlustClient } from "../src/index.ts";

const w = "01938a4e-7c1f-7a3b-9d2e-000000000001", c = "01938a4e-7c1f-7a3b-9d2e-000000000002", a = "01938a4e-7c1f-7a3b-9d2e-000000000004";
const fields = {
  name: "Fire bolt", description: "", kind: "action", seconds: 2, roll: "normal", attack: "+4", damage: "1d10", damageType: "fire",
  boosts: [], rollGrants: [], durationAmount: 1, durationUnit: "minute", rangeFt: 120, areaShape: "", areaFt: 0, saveDc: 99,
  saveAttr: "agility", saveHalf: true, areaLasts: false, areaAt: "", areaFires: "", targetWho: "enemy", targetCount: "one",
  targetN: 1, targets: "others", effects: [],
} as const;
const action = { id: a, fields, revision: 2, origin: "world", card: "On a successful attack roll (+4), strikes one enemy within 120 feet for 1d10 fire damage. Takes 2 seconds." };

function recording(answers: { status: number; body: unknown }[]) {
  const seen: { url: string; method?: string; body?: string; ifMatch?: string }[] = [];
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async (url: string, init: RequestInit) => {
    seen.push({ url: String(url).replace("http://api", ""), method: init.method, body: init.body as string | undefined, ifMatch: (init.headers as Record<string, string>)["if-match"] });
    const x = answers.shift()!;
    return x.status === 204 ? new Response(null, { status: 204 }) : new Response(JSON.stringify(x.body), { status: x.status });
  }) as typeof fetch });
  return { api, seen };
}

test("a world's actions: listed with their cards, typed", async () => {
  const { api, seen } = recording([{ status: 200, body: [action] }]);
  const r = await api.world(w).actions.list();
  assert.ok(r.ok && r.value[0]!.card.startsWith("On a successful attack roll"));
  assert.deepEqual([seen[0]!.method, seen[0]!.url], ["GET", `/worlds/${w}/actions`]);
});

test("saving names the revision loaded; a conflict carries what's saved now", async () => {
  const { api, seen } = recording([
    { status: 409, body: { error: "conflict", message: "Someone else saved a newer revision first." } },
    { status: 200, body: { ...action, revision: 3 } },
  ]);
  const r = await api.world(w).campaign(c).actions.save(action as never, { damage: "2d10" });
  assert.ok(!r.ok && "saved" in r && r.saved.revision === 3);
  assert.deepEqual([seen[0]!.method, seen[0]!.url, seen[0]!.ifMatch, JSON.parse(seen[0]!.body!)], ["PATCH", `/worlds/${w}/campaigns/${c}/actions/${a}`, "2", { fields: { damage: "2d10" } }]);
});

test("a campaign's revert drops its change", async () => {
  const { api, seen } = recording([{ status: 200, body: action }]);
  const r = await api.world(w).campaign(c).actions.revert(action as never);
  assert.ok(r.ok);
  assert.deepEqual([seen[0]!.method, seen[0]!.url, seen[0]!.ifMatch], ["DELETE", `/worlds/${w}/campaigns/${c}/actions/${a}/overlay`, "2"]);
});
