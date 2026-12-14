/**
 * F3c1's API: the GM invites someone to a campaign by email (a new account is made as a player; the email links to the
 * Join page), withdraws an invitation; the invited person sees it on their list and joins. In memory and on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import type { Outbox } from "../src/mail/mailer.ts";
import { setUp } from "./helpers.ts";

type Stores = () => Promise<{ repos?: Parameters<typeof setUp>[2]; drop: () => Promise<void> }>;
const inMemory: Stores = async () => ({ drop: async () => {} });
const onPostgres: Stores = async () => {
  const db = await freshDatabase();
  return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() };
};

for (const [where, stores] of [["in memory", inMemory], ["on PostgreSQL", onPostgres]] as const) {
  test(`${where}: the GM invites a player to a campaign; they see it and join`, async () => {
    const s = await stores();
    const t0 = await setUp([], undefined, s.repos);
    try {
      const loren = await t0.token("email|loren", "loren@example.test");
      await t0.call("/me", loren);
      const wid = (await t0.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id;
      const cid = (await t0.call(`/worlds/${wid}/campaigns`, loren, { method: "POST", json: { name: "Undercity" } })).body.id;
      const players = `/worlds/${wid}/campaigns/${cid}/players`;

      const invited = await t0.call(players, loren, { method: "POST", json: { email: "ada@example.test", name: "Ada" } });
      assert.equal(invited.status, 201, JSON.stringify(invited.body));
      assert.deepEqual([invited.body.sent, invited.body.player.email, invited.body.player.name, invited.body.player.status, invited.body.player.link],
        [true, "ada@example.test", "Ada", "waiting", `http://localhost:3100/join/${cid}`]);
      const mail = (t0.mailer as Outbox).sent.at(-1)!;
      assert.equal(mail.to, "ada@example.test");
      assert.match(mail.subject, /invited you to play in Undercity/);
      assert.match(mail.text, new RegExp(`/join/${cid}`));

      // Ada signs in for the first time (the account the invitation made) and sees the campaign.
      const ada = await t0.token("email|ada", "ada@example.test");
      const mine = await t0.call("/me/campaigns", ada);
      assert.deepEqual(mine.body.campaigns.map((m: any) => [m.campaignName, m.worldName, m.status]), [["Undercity", "Valdris", "waiting"]]);
      const joined = await t0.call(`/me/campaigns/${cid}/join`, ada, { method: "POST", json: {} });
      assert.equal(joined.status, 201, JSON.stringify(joined.body));
      assert.equal(joined.body.campaigns[0].status, "joined");
      assert.equal((await t0.call(players, loren)).body.players[0].status, "joined");
      assert.equal((await t0.call(`${players}/${invited.body.player.userId}`, loren, { method: "DELETE" })).status, 422);

      // Bea is withdrawn before joining: gone from her list, and she can't join.
      const bea = (await t0.call(players, loren, { method: "POST", json: { email: "bea@example.test" } })).body.player;
      assert.equal((await t0.call(`${players}/${bea.userId}`, loren, { method: "DELETE" })).status, 204);
      const beaToken = await t0.token("email|bea", "bea@example.test");
      assert.deepEqual((await t0.call("/me/campaigns", beaToken)).body.campaigns, []);
      assert.equal((await t0.call(`/me/campaigns/${cid}/join`, beaToken, { method: "POST", json: {} })).status, 404);
      assert.deepEqual((await t0.call(players, loren)).body.players.map((p: any) => p.status), ["joined", "withdrawn"]);

      // Only the world's GM sees or changes the campaign's players.
      assert.equal((await t0.call(players, ada)).status, 404);
    } finally {
      await t0.app.close();
      await s.drop();
    }
  });
}
