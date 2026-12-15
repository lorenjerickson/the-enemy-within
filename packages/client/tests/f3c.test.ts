/** F3c1's calls: a campaign's players (the GM invites and withdraws), and the player's campaigns (list; join). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { wanderlustClient } from "../src/index.ts";

const w = "01938a4e-7c1f-7a3b-9d2e-000000000001", c = "01938a4e-7c1f-7a3b-9d2e-000000000002", ada = "01938a4e-7c1f-7a3b-9d2e-000000000005";
const player = { userId: ada, email: "ada@example.test", name: "Ada", status: "waiting", invitedAt: "2026-12-14T03:40:00.000Z", joinedAt: null, link: `http://app/join/${c}` };
const mine = { worldId: w, worldName: "Valdris", campaignId: c, campaignName: "Undercity", gmName: "Loren", status: "joined", invitedAt: "2026-12-14T03:40:00.000Z", joinedAt: "2026-12-14T03:45:00.000Z" };

function recording(answers: { status: number; body: unknown }[]) {
  const seen: { url: string; method?: string; body?: string; ifMatch?: string }[] = [];
  const api = wanderlustClient({ baseUrl: "http://api", token: () => "t", fetch: (async (url: string, init: RequestInit) => {
    seen.push({ url: String(url).replace("http://api", ""), method: init.method, body: init.body as string | undefined, ifMatch: (init.headers as Record<string, string>)["if-match"] });
    const x = answers.shift()!;
    return x.status === 204 ? new Response(null, { status: 204 }) : new Response(JSON.stringify(x.body), { status: x.status });
  }) as typeof fetch });
  return { api, seen };
}

test("the GM invites a player by email, lists the players, and withdraws one", async () => {
  const { api, seen } = recording([{ status: 201, body: { player, sent: true } }, { status: 200, body: { players: [player] } }, { status: 204, body: null }]);
  const invited = await api.world(w).campaign(c).players.invite({ email: "ada@example.test", name: "Ada" });
  assert.ok(invited.ok && invited.value.sent && invited.value.player.status === "waiting");
  const list = await api.world(w).campaign(c).players.list();
  assert.ok(list.ok && list.value.players.length === 1);
  assert.ok((await api.world(w).campaign(c).players.withdraw(ada)).ok);
  assert.deepEqual(seen.map((x) => [x.method, x.url]), [
    ["POST", `/worlds/${w}/campaigns/${c}/players`], ["GET", `/worlds/${w}/campaigns/${c}/players`], ["DELETE", `/worlds/${w}/campaigns/${c}/players/${ada}`],
  ]);
  assert.deepEqual(JSON.parse(seen[0]!.body!), { email: "ada@example.test", name: "Ada" });
});

test("the player lists their campaigns and joins one", async () => {
  const { api, seen } = recording([{ status: 200, body: { campaigns: [{ ...mine, status: "waiting", joinedAt: null }] } }, { status: 201, body: { campaigns: [mine] } }]);
  const list = await api.myCampaigns();
  assert.ok(list.ok && list.value.campaigns[0]!.status === "waiting");
  const joined = await api.joinCampaign(c);
  assert.ok(joined.ok && joined.value.campaigns[0]!.status === "joined");
  assert.deepEqual(seen.map((x) => [x.method, x.url]), [["GET", "/me/campaigns"], ["POST", `/me/campaigns/${c}/join`]]);
});

test("F3c2a: the player rolls health and makes their character in the campaign", async () => {
  const health = { dice: "2d6", rolls: [3, 5], total: 8 };
  const { api, seen } = recording([{ status: 201, body: { health, character: null } }, { status: 400, body: { error: "invalid", message: "Choose one of the creatures you can start as.", issues: [] } }]);
  const rolled = await api.world(w).campaign(c).myCharacter.roll(ada);
  assert.ok(rolled.ok && rolled.value.health?.total === 8);
  const made = await api.world(w).campaign(c).myCharacter.make({ name: "Wren", creature: ada, profession: null, description: "", background: "", image: null, tokenOverhead: null, tokenSide: null });
  assert.ok(!made.ok && made.error.message.startsWith("Choose one"));
  assert.deepEqual(seen.map((x) => [x.method, x.url]), [["POST", `/worlds/${w}/campaigns/${c}/my-character/roll`], ["POST", `/worlds/${w}/campaigns/${c}/my-character`]]);
});

test("F3c2b: the player changes what's theirs on their character, over its revision", async () => {
  const { api, seen } = recording([{ status: 200, body: { health: null, character: null, items: [], history: [{ at: "2026-12-14T07:00:00.000Z", text: "Joined Undercity" }] } }]);
  const r = await api.world(w).campaign(c).myCharacter.change(3, { background: "Docks." });
  assert.ok(r.ok && r.value.history[0]!.text === "Joined Undercity");
  assert.deepEqual(seen.map((x) => [x.method, x.url, x.ifMatch]), [["PATCH", `/worlds/${w}/campaigns/${c}/my-character`, "3"]]);
});

test("F3d1: the GM's characters in a run, and giving one back to the campaign's", async () => {
  const ch = { id: ada, revision: 2 } as never;
  const { api, seen } = recording([{ status: 200, body: [] }, { status: 404, body: { error: "not-found", message: "Not here." } }]);
  const r = await api.world(w).campaign(c).run(ada).characters.list();
  assert.ok(r.ok && r.value.length === 0);
  await api.world(w).campaign(c).run(ada).characters.revert(ch);
  assert.deepEqual(seen.map((x) => [x.method, x.url, x.ifMatch]), [["GET", `/worlds/${w}/campaigns/${c}/runs/${ada}/characters`, undefined], ["POST", `/worlds/${w}/campaigns/${c}/runs/${ada}/characters/${ada}/revert`, "2"]]);
});

test("F3d2: the run's roster, the GM's Roll for health, and changing it", async () => {
  const roster = { characters: [] };
  const { api, seen } = recording([{ status: 200, body: roster }, { status: 201, body: roster }, { status: 201, body: roster }]);
  const run = api.world(w).campaign(c).run(ada);
  assert.ok((await run.roster()).ok);
  await run.rollHealth(ada);
  await run.changeHealth(ada, { how: "damage", amount: 3 });
  const at = `/worlds/${w}/campaigns/${c}/runs/${ada}`;
  assert.deepEqual(seen.map((x) => [x.method, x.url]), [["GET", `${at}/roster`], ["POST", `${at}/characters/${ada}/health/roll`], ["POST", `${at}/characters/${ada}/health`]]);
});
