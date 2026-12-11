import { test } from "node:test";
import assert from "node:assert/strict";
import { wanderlustClient } from "../src/index.ts";

const id = "01938a4e-7c1f-7a3b-9d2e-000000000001";
const fake = (status: number, body: unknown, seen: { url?: string; init?: RequestInit } = {}) =>
  (async (url: string | URL | Request, init?: RequestInit) => {
    seen.url = String(url); seen.init = init;
    return new Response(body === null ? null : JSON.stringify(body), { status });
  }) as typeof fetch;

test("a call carries the token and acting-as, and answers the contract's value", async () => {
  const seen: { url?: string; init?: RequestInit } = {};
  const api = wanderlustClient({ baseUrl: "http://api/", token: () => "tok", actingAs: () => "ch1",
    fetch: fake(200, { id, name: "Loren", email: "l@example.test", roles: ["gm"], worlds: [], watching: [] }, seen) });
  const me = await api.me();
  assert.ok(me.ok && me.value.name === "Loren");
  assert.equal(seen.url, "http://api/me");
  assert.equal((seen.init!.headers as Record<string, string>).authorization, "Bearer tok");
  assert.equal((seen.init!.headers as Record<string, string>)["acting-as"], "ch1");
});

test("API-3 errors arrive typed; 401, bad answers and an unreachable server are failures too", async () => {
  const refused = await wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: fake(422, { error: "refused", reason: "last-admin", message: "There must always be an admin." }) }).revoke(id, "admin");
  assert.ok(!refused.ok && refused.error.error === "refused" && refused.error.reason === "last-admin");
  const signedOut = await wanderlustClient({ baseUrl: "http://api", token: () => null, fetch: fake(401, { error: "unauthenticated" }) }).me();
  assert.ok(!signedOut.ok && signedOut.error.error === "unauthenticated");
  const odd = await wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: fake(200, { nope: true }) }).me();
  assert.ok(!odd.ok && odd.error.error === "server");
  const down = await wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async () => { throw new Error("ECONNREFUSED"); }) as typeof fetch }).me();
  assert.ok(!down.ok && /couldn't be reached/.test(down.error.message));
  const admitted = await wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: fake(204, null) }).admitSpectator(id, id, id, id);
  assert.ok(admitted.ok);
});
