import "reflect-metadata";
import { test } from "node:test";
import assert from "node:assert/strict";
import { io } from "socket.io-client";
import { inMemoryRepositories } from "@wanderlust/services";
import { createApi } from "../src/api.ts";

const make = () => createApi({ repos: inMemoryRepositories(), verify: async () => { throw new Error("no tokens here"); }, settings: { firstAdminEmail: null, appBaseUrl: "http://localhost:3100" } });
import { apiKey } from "../src/live.gateway.ts";

test("a change in one campaign reaches that campaign's play pages, not another's; only the web app may say so", async () => {
  const app = await make();
  await app.listen(0);
  const url = await app.getUrl();
  const join = (campaign: number) => new Promise<ReturnType<typeof io>>((ok) => { const s = io(url, { query: { campaign }, transports: ["websocket"] }); s.on("connect", () => ok(s)); });
  const one = await join(1), two = await join(2);
  const heard: string[] = [];
  one.on("changed", () => heard.push("one"));
  two.on("changed", () => heard.push("two"));
  const post = (key: string) => fetch(`${url}/campaigns/1/changed`, { method: "POST", headers: { "x-tew-key": key } });
  assert.equal((await post("wrong")).status, 403);
  assert.equal((await post(apiKey())).status, 204);
  await new Promise((r) => setTimeout(r, 200));
  assert.deepEqual(heard, ["one"]);
  one.close(); two.close();
  await app.close();
});

test("news of a walk, a ping or an effect reaches the campaign's play pages with its level; anything else is refused", async () => {
  const app = await make();
  await app.listen(0);
  const url = await app.getUrl();
  const s = await new Promise<ReturnType<typeof io>>((ok) => { const c = io(url, { query: { campaign: 1 }, transports: ["websocket"] }); c.on("connect", () => ok(c)); });
  const heard: unknown[] = [];
  s.on("news", (n) => heard.push(n));
  const post = (body: unknown) => fetch(`${url}/campaigns/1/news`, { method: "POST", headers: { "x-tew-key": apiKey(), "content-type": "application/json" }, body: JSON.stringify(body) });
  assert.equal((await post({ kind: "walk", levelId: 7 })).status, 204);
  assert.equal((await post({ kind: "teleport", levelId: 7 })).status, 400);
  await new Promise((r) => setTimeout(r, 200));
  assert.deepEqual(heard, [{ kind: "walk", levelId: 7 }]);
  s.close();
  await app.close();
});
