import { test } from "node:test";
import assert from "node:assert/strict";
import { wanderlustClient } from "../src/index.ts";

const w = "01938a4e-7c1f-7a3b-9d2e-000000000001", c = "01938a4e-7c1f-7a3b-9d2e-000000000002", r = "01938a4e-7c1f-7a3b-9d2e-000000000004";

test("a run's command keeps its key across retries: busy and an unreachable server are tried again", async () => {
  const bodies: { idempotencyKey: string; command: unknown }[] = [];
  const answers = [
    () => new Response(JSON.stringify({ error: "refused", reason: "busy", message: "Busy, try again in a moment." }), { status: 422 }),
    () => { throw new TypeError("fetch failed"); },
    () => new Response(JSON.stringify({ position: 7, events: 1, repeated: false }), { status: 200 }),
  ];
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    return answers.shift()!();
  }) as typeof fetch });
  const pauses: number[] = [];
  const done = await api.world(w).campaign(c).run(r).do({ type: "begin-session" }, { pause: async (ms) => void pauses.push(ms) });
  assert.deepEqual(done, { ok: true, value: { position: 7, events: 1, repeated: false } });
  assert.equal(new Set(bodies.map((b) => b.idempotencyKey)).size, 1);
  assert.deepEqual(pauses, [250, 500]);
});

test("a refusal comes back at once, in the page's words", async () => {
  let calls = 0;
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async () => (calls++, new Response(
    JSON.stringify({ error: "refused", reason: "no-session", message: "There's no session in progress." }), { status: 422 }))) as typeof fetch });
  const no = await api.world(w).campaign(c).run(r).do({ type: "end-session", summary: "" });
  assert.ok(!no.ok && no.error.error === "refused" && no.error.message === "There's no session in progress.");
  assert.equal(calls, 1);
});
