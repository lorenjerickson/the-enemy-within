import "reflect-metadata";
import { test } from "node:test";
import assert from "node:assert/strict";
import { NestFactory } from "@nestjs/core";
import { io } from "socket.io-client";
import { AppModule } from "../src/app.module";
import { apiKey } from "../src/live.gateway";

test("a change in one campaign reaches that campaign's play pages, not another's; only the web app may say so", async () => {
  const app = await NestFactory.create(AppModule, { logger: false });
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
