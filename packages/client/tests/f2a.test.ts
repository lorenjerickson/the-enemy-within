import { test } from "node:test";
import assert from "node:assert/strict";
import { wanderlustClient } from "../src/index.ts";

const w = "01938a4e-7c1f-7a3b-9d2e-000000000001", c = "01938a4e-7c1f-7a3b-9d2e-000000000002", e = "01938a4e-7c1f-7a3b-9d2e-000000000003";
const fields = {
  name: "Withered", description: "", rules: [{ when: "hit_by_source", outcome: "add", dice: "1d6", type: "necrotic" }], duration: { n: 3, unit: "rounds" },
  applySaveAttr: "", applySaveDc: 12, applySaveOutcome: "negates", saveAttr: "", saveDc: 12, saveWhen: "end", saveAction: false,
  endsOnDamage: false, endsOnAttack: false, endsOnTrigger: false, concentration: false, reapply: "refresh", stackLimit: 0,
} as const;
const effect = { id: e, fields, revision: 2, origin: "world", sentences: ["When the source hits you, add 1d6 necrotic damage."] };

function recording(answers: { status: number; body: unknown }[]) {
  const seen: { url: string; method?: string; body?: string; ifMatch?: string }[] = [];
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async (url: string, init: RequestInit) => {
    seen.push({ url: String(url).replace("http://api", ""), method: init.method, body: init.body as string | undefined, ifMatch: (init.headers as Record<string, string>)["if-match"] });
    const a = answers.shift()!;
    return a.status === 204 ? new Response(null, { status: 204 }) : new Response(JSON.stringify(a.body), { status: a.status });
  }) as typeof fetch });
  return { api, seen };
}

test("a world's effects: listed, read back as sentences, typed", async () => {
  const { api, seen } = recording([{ status: 200, body: [effect] }]);
  const r = await api.world(w).effects.list();
  assert.ok(r.ok && r.value[0]!.sentences[0]!.startsWith("When the source hits you"));
  assert.deepEqual([seen[0]!.method, seen[0]!.url], ["GET", `/worlds/${w}/effects`]);
});

test("saving names the revision loaded; a conflict carries what's saved now", async () => {
  const { api, seen } = recording([
    { status: 409, body: { error: "conflict", message: "Someone else saved a newer revision first." } },
    { status: 200, body: { ...effect, revision: 3 } },
  ]);
  const r = await api.world(w).campaign(c).effects.save(effect as never, { saveDc: 14 });
  assert.ok(!r.ok && "saved" in r && r.saved.revision === 3);
  assert.deepEqual([seen[0]!.method, seen[0]!.url, seen[0]!.ifMatch, JSON.parse(seen[0]!.body!)], ["PATCH", `/worlds/${w}/campaigns/${c}/effects/${e}`, "2", { fields: { saveDc: 14 } }]);
});

test("a rule the game can't run comes back as an invalid answer, with its words", async () => {
  const { api } = recording([{ status: 400, body: { error: "invalid", message: "Rule 1: fill in \"dice\".", issues: [] } }]);
  const r = await api.world(w).effects.add(fields as never);
  assert.ok(!r.ok && r.error.error === "invalid" && r.error.message.startsWith("Rule 1"));
});
