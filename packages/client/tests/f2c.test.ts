import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_GEAR } from "@wanderlust/contracts";
import { wanderlustClient } from "../src/index.ts";

const w = "01938a4e-7c1f-7a3b-9d2e-000000000001", i = "01938a4e-7c1f-7a3b-9d2e-000000000005";
const sword = {
  id: i, revision: 2, origin: "world", card: "Deals 1d8 damage within reach.",
  fields: { name: "Ember sword", type: "weapon", description: "", image: null, value: 50, rarity: "uncommon", quality: "fine", ...NO_GEAR, damage: "1d8" },
};

function recording(answers: { status: number; body: unknown }[]) {
  const seen: { url: string; method?: string; body?: string }[] = [];
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async (url: string, init: RequestInit) => {
    seen.push({ url: String(url).replace("http://api", ""), method: init.method, body: init.body as string | undefined });
    const x = answers.shift()!;
    return new Response(JSON.stringify(x.body), { status: x.status });
  }) as typeof fetch });
  return { api, seen };
}

test("an item comes back with its gear and its line", async () => {
  const { api } = recording([{ status: 200, body: [sword] }]);
  const r = await api.world(w).items();
  assert.ok(r.ok);
  assert.deepEqual([r.value[0]!.card, r.value[0]!.fields.damage, r.value[0]!.fields.slots], ["Deals 1d8 damage within reach.", "1d8", []]);
});

test("saving sends only the gear changed, copies included", async () => {
  const { api, seen } = recording([{ status: 200, body: { ...sword, revision: 3 } }]);
  const copy = { from: "Prone", whenUnequipped: "ends" as const, effect: { name: "Knocked flat", description: "", rules: [], duration: "instant" as const, applySaveAttr: "" as const, applySaveDc: 0,
    applySaveOutcome: "negates" as const, saveAttr: "" as const, saveDc: 0, saveWhen: "end" as const, saveAction: false, endsOnDamage: false, endsOnAttack: false, endsOnTrigger: false,
    concentration: false, reapply: "refresh" as const, stackLimit: 0 } };
  const r = await api.world(w).save(sword as never, { effects: [copy] });
  assert.ok(r.ok);
  assert.deepEqual([seen[0]!.method, Object.keys(JSON.parse(seen[0]!.body!).fields)], ["PATCH", ["effects"]]);
});
