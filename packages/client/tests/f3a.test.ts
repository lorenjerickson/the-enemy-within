import { test } from "node:test";
import assert from "node:assert/strict";
import { NEW_CREATURE } from "@wanderlust/contracts";
import { wanderlustClient } from "../src/index.ts";

const w = "01938a4e-7c1f-7a3b-9d2e-000000000001", c = "01938a4e-7c1f-7a3b-9d2e-000000000002";
const rat = "01938a4e-7c1f-7a3b-9d2e-000000000003", ch = "01938a4e-7c1f-7a3b-9d2e-000000000004";
const whiskers = {
  id: ch, fields: { name: "Old Whiskers", creature: rat, rank: null, own: { health: "2d4" } }, revision: 2, origin: "campaign",
  card: "Cave rat: Beast, 1.8 m. Health 2d4.", sheet: { ...NEW_CREATURE, name: "Old Whiskers", health: "2d4" }, creatureName: "Cave rat", rank: null,
  abilities: { attributes: [], speeds: [], actions: [{ name: "Improvise", value: "", from: ["Every actor"] }], effects: [] },
  gear: {},
};

function recording(answers: { status: number; body: unknown }[]) {
  const seen: { url: string; method?: string; body?: string; ifMatch?: string }[] = [];
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async (url: string, init: RequestInit) => {
    seen.push({ url: String(url).replace("http://api", ""), method: init.method, body: init.body as string | undefined, ifMatch: (init.headers as Record<string, string>)["if-match"] });
    const x = answers.shift()!;
    return x.status === 204 ? new Response(null, { status: 204 }) : new Response(JSON.stringify(x.body), { status: x.status });
  }) as typeof fetch });
  return { api, seen };
}

test("a new character is sent to the campaign and reads back over its creature", async () => {
  const { api, seen } = recording([{ status: 201, body: whiskers }]);
  const got = await api.world(w).campaign(c).characters.add({ name: "Old Whiskers", creature: rat, rank: null, own: { health: "2d4" } });
  assert.ok(got.ok && got.value.creatureName === "Cave rat");
  assert.deepEqual([seen[0]!.method, seen[0]!.url], ["POST", `/worlds/${w}/campaigns/${c}/characters`]);
});

test("giving a field back to the creature sends null at its revision", async () => {
  const { api, seen } = recording([{ status: 200, body: { ...whiskers, revision: 3, fields: { ...whiskers.fields, own: {} } } }]);
  const got = await api.world(w).campaign(c).characters.save(whiskers as never, { own: { health: null } });
  assert.ok(got.ok);
  assert.deepEqual([JSON.parse(seen[0]!.body!).fields.own, seen[0]!.ifMatch], [{ health: null }, "2"]);
});

test("F3b: its own gear is sent with the save, and given back to the creature with null", async () => {
  const gear = { back: { item: rat, count: 1, contents: [] } };
  const { api, seen } = recording([{ status: 200, body: { ...whiskers, revision: 3, gear, fields: { ...whiskers.fields, own: { gear } } } }]);
  const got = await api.world(w).campaign(c).characters.save(whiskers as never, { own: { gear } });
  assert.ok(got.ok && got.value.gear.back?.count === 1);
  assert.deepEqual(JSON.parse(seen[0]!.body!).fields.own, { gear });
});
