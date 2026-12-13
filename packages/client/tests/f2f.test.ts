import { test } from "node:test";
import assert from "node:assert/strict";
import { wanderlustClient } from "../src/index.ts";

const w = "01938a4e-7c1f-7a3b-9d2e-000000000001", c = "01938a4e-7c1f-7a3b-9d2e-000000000002";
const s = "01938a4e-7c1f-7a3b-9d2e-000000000010";
const vault = {
  id: s, fields: { name: "Open the vault", description: "", source: "run('Sound the alarm')" }, revision: 1, origin: "world",
  card: "Runs: Sound the alarm (not in the library).", runs: ["Sound the alarm"], missing: ["Sound the alarm"],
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

test("a new script reads back with the scripts it runs and those not in the library", async () => {
  const { api, seen } = recording([{ status: 201, body: vault }]);
  const got = await api.world(w).scripts.add(vault.fields);
  assert.ok(got.ok);
  assert.deepEqual([got.value.missing, seen[0]!.method, seen[0]!.url], [["Sound the alarm"], "POST", `/worlds/${w}/scripts`]);
});

test("a campaign's change to a script is sent at its revision; a conflict comes back with what's saved now", async () => {
  const { api, seen } = recording([{ status: 409, body: { error: "conflict", message: "Someone changed it." } }, { status: 200, body: { ...vault, revision: 4 } }]);
  const got = await api.world(w).campaign(c).scripts.save(vault as never, { source: "game.alarm = true" });
  assert.ok(!got.ok && "saved" in got && got.saved.revision === 4);
  assert.deepEqual([seen[0]!.method, seen[0]!.url, seen[0]!.ifMatch], ["PATCH", `/worlds/${w}/campaigns/${c}/scripts/${s}`, "1"]);
});
