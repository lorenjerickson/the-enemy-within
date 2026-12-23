/**
 * F3c1's API: the GM invites someone to a campaign by email (a new account is made as a player; the email links to the
 * Join page), withdraws an invitation; the invited person sees it on their list and joins. In memory and on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { NEW_CREATURE } from "@wanderlust/contracts";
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

      // Only the world's GM sees or changes the campaign's players (Ada, having joined, is told so rather than "not found").
      assert.equal((await t0.call(players, ada)).status, 403);
    } finally {
      await t0.app.close();
      await s.drop();
    }
  });
}

for (const [where, stores] of [["in memory", inMemory], ["on PostgreSQL", onPostgres]] as const) {
  test(`${where}: a joined player rolls health once and makes their character from what the GM offers`, async () => {
    const s = await stores();
    const t0 = await setUp([], undefined, s.repos);
    try {
      const loren = await t0.token("email|loren", "loren@example.test");
      await t0.call("/me", loren);
      const wid = (await t0.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id;
      const w = `/worlds/${wid}`;
      const rat = (await t0.call(`${w}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Cave rat", health: "2d6", playable: true, equipment: { "main hand": null } } } })).body;
      assert.ok(rat.id, JSON.stringify(rat));
      await t0.call(`${w}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Ogre", health: "6d10" } } });
      await t0.call(`${w}/versions`, loren, { method: "POST", json: {} });
      const cid = (await t0.call(`${w}/campaigns`, loren, { method: "POST", json: { name: "Undercity" } })).body.id;
      const c = `${w}/campaigns/${cid}`;
      const lantern = (await t0.call(`${c}/items`, loren, { method: "POST", json: { fields: { name: "Lantern", type: "tool", description: "", image: null, value: 1, rarity: "mundane", quality: "common", slots: ["main hand"], hands: 1 } } })).body;
      const watch = (await t0.call(`${c}/professions`, loren, { method: "POST", json: { fields: { name: "The Watch", description: "Keepers of the peace." }, firstRank: "Watchman" } })).body;
      const watchman = ((await t0.call(`${c}/ranks`, loren)).body as any[]).find((r) => r.fields.profession === watch.id);
      assert.equal((await t0.call(`${c}/ranks/${watchman.id}`, loren, { method: "PATCH", ifMatch: watchman.revision, json: { fields: { startsWith: [lantern.id] } } })).status, 200);

      await t0.call(`${c}/players`, loren, { method: "POST", json: { email: "ada@example.test", name: "Ada" } });
      const ada = await t0.token("email|ada", "ada@example.test");
      const mine = `${c}/my-character`;
      assert.equal((await t0.call(`${mine}/options`, ada)).status, 404); // invited, not joined: nothing here yet
      await t0.call(`/me/campaigns/${cid}/join`, ada, { method: "POST", json: {} });

      const options = (await t0.call(`${mine}/options`, ada)).body;
      assert.deepEqual([options.campaignName, options.creatures.map((x: any) => [x.name, x.health])], ["Undercity", [["Cave rat", "2d6"]]]);
      assert.deepEqual(options.professions.map((p: any) => [p.name, p.firstRank?.name, p.firstRank?.startsWith]), [["The Watch", "Watchman", ["Lantern"]]]);
      const fresh = (await t0.call(mine, ada)).body;
      assert.deepEqual([fresh.health, fresh.character, fresh.history.map((h: any) => h.text)], [null, null, ["Invited to Undercity", "Joined Undercity"]]);

      const make = { name: "Wren", creature: rat.id, profession: watch.id, description: "Small and quick.", background: "Grew up in the sewers.", image: null, tokenOverhead: null, tokenSide: null };
      const early = await t0.call(mine, ada, { method: "POST", json: make });
      assert.equal(early.status, 400);
      assert.match(early.body.message, /Roll your health first/);

      const rolled = (await t0.call(`${mine}/roll`, ada, { method: "POST", json: { creature: rat.id } })).body;
      assert.equal(rolled.health.dice, "2d6");
      assert.equal(rolled.health.rolls.length, 2);
      assert.equal(rolled.health.total, rolled.health.rolls[0] + rolled.health.rolls[1]);
      const again = await t0.call(`${mine}/roll`, ada, { method: "POST", json: { creature: rat.id } });
      assert.equal(again.status, 422);
      assert.match(again.body.message, /rolled your health already/);

      const made = await t0.call(mine, ada, { method: "POST", json: make });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const ch = made.body.character;
      assert.deepEqual([ch.fields.name, ch.creatureName, ch.rank?.name, ch.sheet.description, ch.fields.own.background], ["Wren", "Cave rat", "Watchman", "Small and quick.", "Grew up in the sewers."]);
      assert.equal(ch.gear["main hand"].item, lantern.id);
      assert.deepEqual(made.body.health, rolled.health);
      assert.equal((await t0.call(mine, ada, { method: "POST", json: make })).status, 422); // one character per campaign

      // F3c2b: her character's short history, the items for its Gear panel, and changing what's hers.
      const hers = (await t0.call(mine, ada)).body;
      assert.deepEqual(hers.history.map((h: any) => h.text), ["Invited to Undercity", "Joined Undercity", `Rolled ${rolled.health.total} health on 2d6`, "Made for Undercity"]);
      assert.deepEqual(hers.items.map((i: any) => i.fields.name), ["Lantern"]);
      const changed = await t0.call(mine, ada, { method: "PATCH", ifMatch: ch.revision, json: { name: "Wren Ashby", background: "Ran away from the sewers.", gear: {}, creature: lantern.id } });
      assert.equal(changed.status, 200, JSON.stringify(changed.body));
      assert.deepEqual([changed.body.character.fields.name, changed.body.character.fields.own.background, changed.body.character.creatureName], ["Wren Ashby", "Ran away from the sewers.", "Cave rat"]);
      assert.equal(changed.body.character.gear["main hand"] ?? null, null);
      assert.equal((await t0.call(mine, ada, { method: "PATCH", ifMatch: ch.revision, json: { name: "Stale" } })).status, 409);
      const overfull = await t0.call(mine, ada, { method: "PATCH", ifMatch: changed.body.character.revision, json: { gear: { "main hand": { item: lantern.id, count: 2, contents: [] } } } });
      assert.equal(overfull.status, 400);
      assert.match(overfull.body.message, /only carry what it has/); // a player adds nothing: the GM does
      // The Tavern stash: what she took out waits there; she puts it back, takes it out again, throws it away.
      assert.deepEqual(changed.body.stash, [{ item: lantern.id, name: "Lantern", count: 1 }]);
      const back = await t0.call(mine, ada, { method: "PATCH", ifMatch: changed.body.character.revision, json: { gear: { "main hand": { item: lantern.id, count: 1, contents: [] } } } });
      assert.equal(back.status, 200, JSON.stringify(back.body));
      assert.deepEqual([back.body.character.gear["main hand"].item, back.body.stash], [lantern.id, []]);
      const out = (await t0.call(mine, ada, { method: "PATCH", ifMatch: back.body.character.revision, json: { gear: {} } })).body;
      assert.equal((await t0.call(mine, ada, { method: "PATCH", ifMatch: out.character.revision, json: { drop: { [lantern.id]: 2 } } })).status, 400);
      const dropped = (await t0.call(mine, ada, { method: "PATCH", ifMatch: out.character.revision, json: { drop: { [lantern.id]: 1 } } })).body;
      assert.deepEqual(dropped.stash, []);

      // The GM sees it: on the Players tab, and among the campaign's characters.
      assert.equal((await t0.call(`${c}/players`, loren)).body.players[0].characterName, "Wren Ashby");
      assert.deepEqual((await t0.call(`${c}/characters`, loren)).body.map((x: any) => x.fields.name), ["Wren Ashby"]);
      // A player can't use the GM's calls.
      assert.equal((await t0.call(`${c}/characters`, ada)).status, 403);
    } finally {
      await t0.app.close();
      await s.drop();
    }
  });
}

for (const [where, stores] of [["in memory", inMemory], ["on PostgreSQL", onPostgres]] as const) {
  test(`${where}: F3d1: a run's characters read through from its campaign version; its changes and its own characters are events`, async () => {
    const s = await stores();
    const t0 = await setUp([], undefined, s.repos);
    try {
      const loren = await t0.token("email|loren", "loren@example.test");
      await t0.call("/me", loren);
      const wid = (await t0.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id;
      const w = `/worlds/${wid}`;
      const rat = (await t0.call(`${w}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Cave rat", health: "2d6" } } })).body;
      await t0.call(`${w}/versions`, loren, { method: "POST", json: {} });
      const cid = (await t0.call(`${w}/campaigns`, loren, { method: "POST", json: { name: "Undercity" } })).body.id;
      const c = `${w}/campaigns/${cid}`;
      const whiskers = (await t0.call(`${c}/characters`, loren, { method: "POST", json: { fields: { name: "Whiskers", creature: rat.id, rank: null } } })).body;
      assert.ok(whiskers.id, JSON.stringify(whiskers));
      await t0.call(`${c}/versions`, loren, { method: "POST", json: {} });
      const rid = (await t0.call(`${c}/runs`, loren, { method: "POST", json: { name: "Night one" } })).body.id;
      const r = `${c}/runs/${rid}`;

      const inRun = (await t0.call(`${r}/characters`, loren)).body;
      assert.deepEqual(inRun.map((x: any) => x.fields.name), ["Whiskers"]);
      assert.deepEqual((await t0.call(`${r}/creatures`, loren)).body.map((x: any) => x.fields.name), ["Cave rat"]); // read as the run sees it
      assert.notEqual((await t0.call(`${r}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Sneaky" } } })).status, 201);
      const changed = await t0.call(`${r}/characters/${whiskers.id}`, loren, { method: "PATCH", ifMatch: inRun[0].revision, json: { fields: { name: "Whiskers the Bold", own: { health: "3d6" } } } });
      assert.equal(changed.status, 200, JSON.stringify(changed.body));
      assert.deepEqual([changed.body.fields.name, changed.body.sheet.health, changed.body.origin], ["Whiskers the Bold", "3d6", "changed-here"]);
      assert.equal((await t0.call(`${c}/characters/${whiskers.id}`, loren)).body.fields.name, "Whiskers"); // the campaign's is untouched
      assert.equal((await t0.call(`${r}/characters/${whiskers.id}`, loren, { method: "PATCH", ifMatch: inRun[0].revision, json: { fields: { name: "Stale" } } })).status, 409);

      const guard = await t0.call(`${r}/characters`, loren, { method: "POST", json: { fields: { name: "Sewer guard", creature: rat.id, rank: null } } });
      assert.equal(guard.status, 201, JSON.stringify(guard.body));
      assert.equal(guard.body.origin, "run");
      assert.deepEqual((await t0.call(`${r}/characters`, loren)).body.map((x: any) => x.fields.name), ["Sewer guard", "Whiskers the Bold"]);
      assert.deepEqual((await t0.call(`${c}/characters`, loren)).body.map((x: any) => x.fields.name), ["Whiskers"]);

      const back = await t0.call(`${r}/characters/${whiskers.id}/revert`, loren, { method: "POST", ifMatch: changed.body.revision, json: {} });
      assert.equal(back.status, 201, JSON.stringify(back.body));
      assert.deepEqual([back.body.fields.name, back.body.sheet.health], ["Whiskers", "2d6"]);
      const log = (await t0.call(`${r}`, loren)).body;
      assert.ok(JSON.stringify(log).includes("Sewer guard"), "the run's log names what was made");

      // F3d2: health in the run, and the roster
      const roster0 = (await t0.call(`${r}/roster`, loren)).body;
      assert.deepEqual(roster0.characters.map((x: any) => [x.name, x.health, x.healthDice]), [["Sewer guard", null, "2d6"], ["Whiskers", null, "2d6"]]);
      assert.equal((await t0.call(`${r}/characters/${whiskers.id}/health`, loren, { method: "POST", json: { how: "damage", amount: 1 } })).body.message, "Roll Whiskers's health first.");
      const rolledR = await t0.call(`${r}/characters/${whiskers.id}/health/roll`, loren, { method: "POST", json: {} });
      assert.equal(rolledR.status, 201, JSON.stringify(rolledR.body));
      const wh = rolledR.body.characters.find((x: any) => x.id === whiskers.id).health;
      assert.equal(wh.rolls.length, 2);
      assert.equal(wh.max, Math.max(1, wh.rolls[0] + wh.rolls[1]));
      assert.equal(wh.current, wh.max);
      assert.match((await t0.call(`${r}/characters/${whiskers.id}/health/roll`, loren, { method: "POST", json: {} })).body.message, /has been rolled/);
      await t0.call(`${r}/characters/${whiskers.id}/health`, loren, { method: "POST", json: { how: "temporary", amount: 2 } });
      const hit = (await t0.call(`${r}/characters/${whiskers.id}/health`, loren, { method: "POST", json: { how: "damage", amount: 100 } })).body;
      const downW = hit.characters.at(-1);
      assert.deepEqual([downW.name, downW.health.current, downW.health.temporary, downW.down], ["Whiskers", 0, 0, true]); // the living first
      const back2 = (await t0.call(`${r}/characters/${whiskers.id}/health`, loren, { method: "POST", json: { how: "restore" } })).body;
      assert.equal(back2.characters.find((x: any) => x.id === whiskers.id).health.current, wh.max);
      assert.equal((await t0.call(`${r}/characters/${whiskers.id}/health`, loren, { method: "POST", json: { how: "heal", amount: -1 } })).status, 400);

    } finally {
      await t0.app.close();
      await s.drop();
    }
  });
}

/** F6a1: a player's character joins a run and leaves it; one run at a time; the GM takes it out; the log records each. */
for (const [where, stores] of [["in memory", inMemory], ["on PostgreSQL", onPostgres]] as const) {
  test(`F6a1 ${where}: Wren joins a run, can't join a second, leaves; the GM takes her out; only the GM's characters are rolled for`, async () => {
    const s = await stores();
    const t0 = await setUp([], undefined, s.repos);
    try {
      const loren = await t0.token("email|loren", "loren@example.test");
      await t0.call("/me", loren);
      const wid = (await t0.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id;
      const w = `/worlds/${wid}`;
      const rat = (await t0.call(`${w}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Cave rat", health: "2d6", playable: true, equipment: { "main hand": null } } } })).body;
      // F6c1: a check written on the rat, blind (only the GM sees how it went).
      const tracks = await t0.call(`${w}/discoveries`, loren, { method: "POST", json: { fields: { name: "Its tracks", on: [{ kind: "creature", id: rat.id }],
        paths: [{ kind: "encounter", who: { kind: "creature", id: rat.id }, check: { roll: "skill:perception", from: 1, to: null, blind: true } }] } } });
      assert.equal(tracks.status, 201, JSON.stringify(tracks.body));
      await t0.call(`${w}/versions`, loren, { method: "POST", json: {} });
      const cid = (await t0.call(`${w}/campaigns`, loren, { method: "POST", json: { name: "Undercity" } })).body.id;
      const c = `${w}/campaigns/${cid}`;
      await t0.call(`${c}/versions`, loren, { method: "POST", json: {} });
      const r1 = (await t0.call(`${c}/runs`, loren, { method: "POST", json: { name: "Night one" } })).body.id;
      const r2 = (await t0.call(`${c}/runs`, loren, { method: "POST", json: { name: "Night two" } })).body.id;
      await t0.call(`${c}/players`, loren, { method: "POST", json: { email: "ada@example.test", name: "Ada", run: { id: r1, mode: "new" } } });
      assert.match((t0.mailer as Outbox).sent.at(-1)!.text, /play in Night one, a run of Undercity in Valdris, with a new character, on Wanderlust/);
      const ada = await t0.token("email|ada", "ada@example.test");
      await t0.call(`/me/campaigns/${cid}/join`, ada, { method: "POST", json: {} });
      const mine = `${c}/my-character`;
      // F6a1b: she sees only the run she's invited to, and can't join another.
      assert.deepEqual((await t0.call(`${mine}/runs`, ada)).body.runs.map((r: any) => [r.name, r.invited]), [["Night one", "new"]]);

      const early = await t0.call(`${mine}/runs/${r1}/join`, ada, { method: "POST", json: {} });
      assert.deepEqual([early.status, early.body.message], [422, "Make your character first."]);
      await t0.call(`${mine}/roll`, ada, { method: "POST", json: { creature: rat.id } });
      const made = await t0.call(mine, ada, { method: "POST", json: { name: "Wren", creature: rat.id, profession: null, description: "", background: "", image: null, tokenOverhead: null, tokenSide: null } });
      assert.ok(made.status < 300, JSON.stringify(made.body));
      assert.equal((await t0.call(`${c}/runs/${r1}/my-party`, ada)).status, 403, "not in the run yet");

      // C1c: only a character the GM approved is admitted to a run.
      assert.equal((await t0.call(mine, ada)).body.approved, false);
      const unapproved = await t0.call(`${mine}/runs/${r1}/join`, ada, { method: "POST", json: {} });
      assert.deepEqual([unapproved.status, unapproved.body.message], [422, "Your character is waiting for the GM to approve it."]);
      const adaRow = (await t0.call(`${c}/players`, loren)).body.players.find((x: any) => x.email === "ada@example.test");
      assert.deepEqual([adaRow.characterId, adaRow.approved], [made.body.character.id, false], "the GM sees it waiting");
      assert.equal((await t0.call(`${c}/players/${adaRow.userId}/approve`, ada, { method: "POST", json: {} })).status, 403, "a player can't approve");
      assert.equal((await t0.call(`${c}/players/${adaRow.userId}/approve`, loren, { method: "POST", json: {} })).status, 204);
      assert.equal((await t0.call(mine, ada)).body.approved, true);

      const joined = await t0.call(`${mine}/runs/${r1}/join`, ada, { method: "POST", json: {} });
      assert.equal(joined.status, 200, JSON.stringify(joined.body));
      assert.deepEqual(joined.body.runs.map((r: any) => [r.name, r.mine, r.invited]), [["Night one", true, null]]);
      assert.equal((await t0.call(`${mine}/runs/${r1}/join`, ada, { method: "POST", json: {} })).status, 200, "joining again changes nothing");
      const second = await t0.call(`${mine}/runs/${r2}/join`, ada, { method: "POST", json: {} });
      assert.deepEqual([second.status, second.body.message], [422, "Your character is in another run: leave it first."]);
      // C1c (Loren: "reapproval required"): a player's change waits for the GM again; it stays in the run it's in.
      const before = (await t0.call(mine, ada)).body.character;
      const changedBg = await t0.call(mine, ada, { method: "PATCH", ifMatch: before.revision, json: { background: "Grew up on the ferry docks." } });
      assert.equal(changedBg.status, 200, JSON.stringify(changedBg.body));
      assert.equal((await t0.call(mine, ada)).body.approved, false);
      assert.equal((await t0.call(`${c}/players`, loren)).body.players.find((x: any) => x.email === "ada@example.test").approved, false);
      assert.deepEqual((await t0.call(`${mine}/runs`, ada)).body.runs.map((r: any) => [r.name, r.mine]), [["Night one", true]], "still in the run it's in");
      assert.equal((await t0.call(`${c}/players/${adaRow.userId}/approve`, loren, { method: "POST", json: {} })).status, 204);
      const tavern = (await t0.call("/me/campaigns/tavern", ada)).body.characters;
      assert.deepEqual(tavern.map((x: any) => [x.name, x.worldName, x.run?.name ?? null, x.campaigns.map((k: any) => k.name)]), [["Wren", "Valdris", "Night one", ["Undercity"]]]);
      const party = (await t0.call(`${c}/runs/${r1}/my-party`, ada)).body;
      assert.deepEqual(party.members.map((m: any) => [m.player, m.character.name]), [["Ada", "Wren"]]);
      assert.deepEqual((await t0.call(`${c}/runs/${r1}/party`, loren)).body.members.map((m: any) => m.character.name), ["Wren"]);

      // F6c1: the GM doesn't roll a player's character's checks: they're asked of the player, who rolls them.
      const wren = party.members[0].character.id;
      const rolls = `${c}/runs/${r1}/rolls`;
      const ask = await t0.call(`${c}/runs/${r1}/checks/roll`, loren, { method: "POST", json: { at: rat.id, roll: "skill:perception", character: wren } });
      assert.deepEqual([ask.status, ask.body.waiting], [201, true], JSON.stringify(ask.body));
      const again = await t0.call(`${c}/runs/${r1}/checks/roll`, loren, { method: "POST", json: { at: rat.id, roll: "skill:perception", character: wren } });
      assert.equal(again.body.asked, ask.body.asked, "asked again from the same source: the one roll");
      // Two sources asking the same save are two rolls (Loren); one of them blind.
      const dart = await t0.call(`${rolls}/ask`, loren, { method: "POST", json: { character: wren, roll: "save:agility", dc: 12, blind: false } });
      const spike = await t0.call(`${rolls}/ask`, loren, { method: "POST", json: { character: wren, roll: "save:agility", dc: 12, blind: true } });
      assert.equal(dart.status, 201, JSON.stringify(dart.body));
      assert.notEqual(dart.body.request, spike.body.request);
      assert.equal((await t0.call(`${rolls}/ask`, loren, { method: "POST", json: { character: wren, roll: "save:agility", blind: false } })).body.message, "Give the save a DC.");
      assert.deepEqual((await t0.call(rolls, loren)).body.map((x: any) => [x.roll, x.blind, x.status]), [["skill:perception", true, "waiting"], ["save:agility", false, "waiting"], ["save:agility", true, "waiting"]]);
      assert.equal((await t0.call(rolls, ada)).status, 403, "only the GM sees every roll asked");
      // The player's queue: first asked, first rolled, and how many more.
      let queue = (await t0.call(`${rolls}/mine`, ada)).body;
      assert.ok(queue.open, JSON.stringify(queue));
      assert.deepEqual([queue.open.roll, queue.open.result, queue.more], ["skill:perception", null, 2]);
      assert.equal((await t0.call(`${rolls}/${queue.open.id}/roll`, loren, { method: "POST", json: {} })).body.message, "Only its player rolls it.");
      assert.equal((await t0.call(`${rolls}/${queue.open.id}/close`, ada, { method: "POST", json: {} })).body.message, "Roll it first.");
      queue = (await t0.call(`${rolls}/${queue.open.id}/roll`, ada, { method: "POST", json: {} })).body;
      assert.ok(queue.open, JSON.stringify(queue));
      assert.deepEqual([queue.open.roll, queue.open.blind, queue.open.result, queue.more], ["skill:perception", true, null, 2], "the rolled one stays until it's closed; blind: no result for her");
      const tracked = (await t0.call(`${c}/runs/${r1}/discoveries/${tracks.body.id}/checks`, loren)).body[0];
      assert.deepEqual([tracked.blind, tracked.rolled.map((x: any) => x.name), tracked.waiting], [true, ["Wren"], []], "her roll settled the written check");
      queue = (await t0.call(`${rolls}/${queue.open.id}/close`, ada, { method: "POST", json: {} })).body;
      assert.deepEqual([queue.open.roll, queue.open.blind, queue.more], ["save:agility", false, 1]);
      const dartRolled = (await t0.call(`${rolls}/${queue.open.id}/roll`, ada, { method: "POST", json: {} })).body;
      assert.equal(dartRolled.open.result.total, dartRolled.open.result.faces[0] + dartRolled.open.result.modifier);
      assert.match(dartRolled.open.result.outcome, /^You rolled \d+: you (make|don't make) it\.$/);
      queue = (await t0.call(`${rolls}/${dartRolled.open.id}/close`, ada, { method: "POST", json: {} })).body;
      // Blind: she rolls, but never sees the dice or the total; the GM sees both.
      assert.deepEqual([queue.open.blind, queue.more], [true, 0]);
      const blind = (await t0.call(`${rolls}/${queue.open.id}/roll`, ada, { method: "POST", json: {} })).body;
      assert.deepEqual([blind.open.blind, blind.open.result], [true, null]);
      const gmSees = (await t0.call(rolls, loren)).body.at(-1);
      assert.deepEqual([gmSees.status, typeof gmSees.total, gmSees.faces.length], ["rolled", "number", 2]);
      assert.equal((await t0.call(rolls, loren)).body[1].faces, null, "not blind: the GM sees the report, not the dice");
      const herLog = JSON.stringify((await t0.call(`${c}/runs/${r1}`, ada)).body);
      assert.ok(!herLog.includes('"type":"check"'), "the blind check's total isn't in her log");
      assert.ok(!herLog.includes('"type":"roll"'), "roll lines are the GM's");
      await t0.call(`${rolls}/${blind.open.id}/close`, ada, { method: "POST", json: {} });
      // F6c2 (Loren): the GM gives advantage or disadvantage; the ask starts on the system's (nothing grants one yet).
      assert.deepEqual((await t0.call(`${rolls}/preset?character=${wren}&roll=skill:perception`, loren)).body, { mode: "normal" });
      for (const mode of ["advantage", "disadvantage"] as const) {
        await t0.call(`${rolls}/ask`, loren, { method: "POST", json: { character: wren, roll: "skill:stealth", blind: false, mode } });
        const open = (await t0.call(`${rolls}/mine`, ada)).body.open;
        assert.deepEqual([open.mode, open.parts[0]], [mode, { formula: "1d20", source: "Stealth check" }]);
        const done = (await t0.call(`${rolls}/${open.id}/roll`, ada, { method: "POST", json: {} })).body.open.result;
        const [a, b] = done.faces;
        assert.equal(done.faces.length, 2, "both dice");
        assert.equal(done.faces[done.kept], mode === "advantage" ? Math.max(a, b) : Math.min(a, b), `${mode}: the ${mode === "advantage" ? "higher" : "lower"} is kept`);
        assert.equal(done.total, done.faces[done.kept] + done.modifier);
        assert.equal((await t0.call(rolls, loren)).body.at(-1).mode, mode);
        await t0.call(`${rolls}/${open.id}/close`, ada, { method: "POST", json: {} });
      }

      // Leaving is refused while a session is being played.
      await t0.call(`${c}/runs/${r1}/commands`, loren, { method: "POST", json: { idempotencyKey: "session-1-open", command: { type: "open-session" } } });
      await t0.call(`${c}/runs/${r1}/commands`, loren, { method: "POST", json: { idempotencyKey: "session-1-begin", command: { type: "begin-session" } } });
      const during = await t0.call(`${mine}/leave`, ada, { method: "POST", json: {} });
      assert.deepEqual([during.status, during.body.message], [422, "You can't leave while a session is being played."]);
      await t0.call(`${c}/runs/${r1}/commands`, loren, { method: "POST", json: { idempotencyKey: "session-1-end", command: { type: "end-session", summary: "" } } });
      const left = await t0.call(`${mine}/leave`, ada, { method: "POST", json: {} });
      assert.deepEqual([left.status, left.body.runs.some((r: any) => r.mine)], [200, false]);
      assert.equal((await t0.call(`${c}/runs/${r1}/my-party`, ada)).status, 403, "out of the run");
      assert.equal((await t0.call("/me/campaigns/tavern", ada)).body.characters[0].run, null, "back in the Tavern");

      // F6a1b: no joining a run she isn't invited to; the GM invites her to the second, and takes her out of it.
      const uninvited = await t0.call(`${mine}/runs/${r2}/join`, ada, { method: "POST", json: {} });
      assert.deepEqual([uninvited.status, uninvited.body.message], [422, "You haven't been invited to play in that run."]);
      await t0.call(`${c}/players`, loren, { method: "POST", json: { email: "ada@example.test", run: { id: r2, mode: "existing" } } });
      assert.equal((await t0.call(`${mine}/runs/${r2}/join`, ada, { method: "POST", json: {} })).status, 200);
      const adaId = party.members[0].userId;
      assert.deepEqual((await t0.call(`${c}/runs/${r2}/party/${adaId}`, loren, { method: "DELETE" })).body.members, []);
      const log = (await t0.call(`${c}/runs/${r1}`, loren)).body;
      const words = JSON.stringify(log);
      assert.match(words, /"type":"party","how":"joined","name":"Wren"/);
      assert.match(words, /"type":"party","how":"left","name":"Wren","taken":false/);
      assert.match(JSON.stringify((await t0.call(`${c}/runs/${r2}`, loren)).body), /"how":"left","name":"Wren","taken":true/);

      // F6a1b: the one invitation also lets someone new watch a run.
      const watch = await t0.call(`${c}/runs/${r1}/spectators/invite`, loren, { method: "POST", json: { email: "cy@example.test", name: "Cy" } });
      assert.deepEqual([watch.status, watch.body.sent], [201, true], JSON.stringify(watch.body));
      assert.match((t0.mailer as Outbox).sent.at(-1)!.subject, /invited you to watch Night one/);
      const cy = await t0.token("email|cy", "cy@example.test");
      await t0.call("/me", cy);
      assert.equal((await t0.call(`${c}/runs/${r1}`, cy)).status, 200, "Cy watches");
      // F6a1b: Wren is brought into another campaign of the world. Its own creature isn't there, so she chooses one.
      const sewer = (await t0.call(`${c}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Sewer rat", health: "2d6", playable: true, equipment: { "main hand": null } } } })).body;
      assert.ok(sewer.id, JSON.stringify(sewer));
      const cid2 = (await t0.call(`${w}/campaigns`, loren, { method: "POST", json: { name: "Overcity" } })).body.id;
      const c2 = `${w}/campaigns/${cid2}`;
      await t0.call(`${c2}/versions`, loren, { method: "POST", json: {} });
      const r3 = (await t0.call(`${c2}/runs`, loren, { method: "POST", json: { name: "Dawn" } })).body.id;
      await t0.call(`${c2}/players`, loren, { method: "POST", json: { email: "ada@example.test", run: { id: r3, mode: "existing" } } });
      await t0.call(`/me/campaigns/${cid2}/join`, ada, { method: "POST", json: {} });
      const bringable = (await t0.call(`${c2}/my-character/bring`, ada)).body.characters;
      assert.deepEqual(bringable.map((x: any) => [x.name, x.back, x.creature, x.profession]), [["Wren", false, rat.id, null]], "the world's creature comes along");
      const brought = await t0.call(`${c2}/my-character/bring`, ada, { method: "POST", json: { character: bringable[0].id, creature: rat.id, profession: null } });
      assert.equal(brought.status, 201, JSON.stringify(brought.body));
      assert.equal(brought.body.character.fields.name, "Wren");
      // C1c: a character brought to another campaign waits for that campaign's GM.
      assert.equal((await t0.call(`${c2}/my-character/runs/${r3}/join`, ada, { method: "POST", json: {} })).status, 422);
      const ada2 = (await t0.call(`${c2}/players`, loren)).body.players.find((x: any) => x.email === "ada@example.test");
      await t0.call(`${c2}/players/${ada2.userId}/approve`, loren, { method: "POST", json: {} });
      assert.equal((await t0.call(`${c2}/my-character/runs/${r3}/join`, ada, { method: "POST", json: {} })).status, 200);
      const tavern2 = (await t0.call("/me/campaigns/tavern", ada)).body.characters;
      assert.deepEqual(tavern2.map((x: any) => [x.name, x.run?.name ?? null, x.campaigns.length]), [["Wren", "Dawn", 2]], "one character, two loadouts");
      assert.deepEqual((await t0.call(`${c2}/runs/${r3}/party`, loren)).body.members.map((m: any) => m.character.name), ["Wren"]);
    } finally {
      await t0.app.close();
      await s.drop();
    }
  });
}

/** F6a2: the GM opens a session's lobby; the player checks in; the GM plays for them or undoes it; the summary. */
for (const [where, stores] of [["in memory", inMemory], ["on PostgreSQL", onPostgres]] as const) {
  test(`F6a2 ${where}: a session's lobby, check-in, playing for a player, and the session's summary`, async () => {
    const s = await stores();
    const t0 = await setUp([], undefined, s.repos);
    try {
      const loren = await t0.token("email|loren", "loren@example.test");
      await t0.call("/me", loren);
      const wid = (await t0.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id;
      const w = `/worlds/${wid}`;
      const rat = (await t0.call(`${w}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Cave rat", health: "2d6", playable: true, equipment: { "main hand": null } } } })).body;
      await t0.call(`${w}/versions`, loren, { method: "POST", json: {} });
      const cid = (await t0.call(`${w}/campaigns`, loren, { method: "POST", json: { name: "Undercity" } })).body.id;
      const c = `${w}/campaigns/${cid}`;
      await t0.call(`${c}/versions`, loren, { method: "POST", json: {} });
      const r1 = (await t0.call(`${c}/runs`, loren, { method: "POST", json: { name: "Night one" } })).body.id;
      await t0.call(`${c}/players`, loren, { method: "POST", json: { email: "ada@example.test", name: "Ada", run: { id: r1, mode: "new" } } });
      const ada = await t0.token("email|ada", "ada@example.test");
      await t0.call(`/me/campaigns/${cid}/join`, ada, { method: "POST", json: {} });
      const mine = `${c}/my-character`;
      await t0.call(`${mine}/roll`, ada, { method: "POST", json: { creature: rat.id } });
      await t0.call(mine, ada, { method: "POST", json: { name: "Wren", creature: rat.id, profession: null, description: "", background: "", image: null, tokenOverhead: null, tokenSide: null } });
      const adaUser = (await t0.call(`${c}/players`, loren)).body.players.find((x: any) => x.email === "ada@example.test").userId;
      await t0.call(`${c}/players/${adaUser}/approve`, loren, { method: "POST", json: {} });
      await t0.call(`${mine}/runs/${r1}/join`, ada, { method: "POST", json: {} });
      const cmd = (key: string, command: unknown) => t0.call(`${c}/runs/${r1}/commands`, loren, { method: "POST", json: { idempotencyKey: key, command } });
      const run = `${c}/runs/${r1}`;

      // F6P1: no session, nothing waiting; once the GM opens one, it's waiting for her character, until her lobby is open.
      assert.deepEqual((await t0.call("/me/campaigns/sessions", ada)).body.sessions, [], "no session yet");
      assert.equal((await cmd("open-1-key", { type: "open-session" })).status, 200);
      assert.deepEqual((await t0.call(`${run}/my-party`, ada)).body.lobby, { session: 1, open: true, who: [] }, "the player sees the session open");
      assert.deepEqual((await t0.call("/me/campaigns/sessions", ada)).body.sessions.map((x: any) => [x.runName, x.character, x.session, x.began, x.present, x.keptOut]),
        [["Night one", "Wren", 1, false, false, false]], "session 1 of Night one is waiting for Wren");
      const here = await t0.call(`${run}/my-party/presence`, ada, { method: "POST", json: {} });
      assert.deepEqual([here.status, here.body.present.length, here.body.lobby.who], [200, 1, []], "her open lobby makes her present; nothing is written to the run");
      assert.equal((await t0.call("/me/campaigns/sessions", ada)).body.sessions[0].present, true);
      assert.equal((await t0.call(`${run}/party`, loren)).body.present.length, 1, "the GM sees her here");
      // F6b1: a player in the run views it, as a player.
      const seen = await t0.call(run, ada);
      assert.deepEqual([seen.status, seen.body.viewer, seen.body.state.lobby?.open], [200, "player", true], JSON.stringify(seen.body));
      assert.equal((await cmd("open-2-key", { type: "open-session" })).status, 422, "open already");
      const adaId = (await t0.call(`${run}/party`, loren)).body.members[0].userId;
      assert.equal((await t0.call(`${run}/party/${adaId}/attendance`, loren, { method: "PUT", json: { how: "played-for" } })).status, 200);
      assert.deepEqual((await t0.call(run, loren)).body.state.lobby.who.map((x: any) => [x.name, x.how]), [["Wren", "played-for"]]);
      await t0.call(`${run}/party/${adaId}/attendance`, loren, { method: "PUT", json: { how: null } });
      assert.deepEqual((await t0.call(run, loren)).body.state.lobby.who, [], "undone");
      // F6P1: kept out, she isn't present (though her page is open), and the session isn't waiting for her.
      await t0.call(`${run}/party/${adaId}/attendance`, loren, { method: "PUT", json: { how: "kept-out" } });
      assert.deepEqual((await t0.call(`${run}/my-party/presence`, ada, { method: "POST", json: {} })).body.present, [], "kept out: not counted as here");
      assert.equal((await t0.call("/me/campaigns/sessions", ada)).body.sessions[0].keptOut, true);
      await t0.call(`${run}/party/${adaId}/attendance`, loren, { method: "PUT", json: { how: null } });
      await t0.call(`${run}/my-party/presence`, ada, { method: "POST", json: {} });

      await cmd("begin-1-key", { type: "begin-session" });
      assert.equal((await t0.call(run, loren)).body.state.lobby.open, false, "the lobby closes when play begins");
      assert.deepEqual((await t0.call(run, loren)).body.state.lobby.who.map((x: any) => [x.name, x.how]), [["Wren", "here"]], "who was present is recorded as play begins");
      assert.deepEqual((await t0.call("/me/campaigns/sessions", ada)).body.sessions.map((x: any) => [x.session, x.began]), [[1, true]], "under way");
      await cmd("clock-1-key", { type: "advance-clock", minutes: 90 });
      await cmd("end-1-key", { type: "end-session", summary: "Good night." });
      const view = (await t0.call(run, loren)).body;
      assert.equal(view.state.lobby ?? null, null);
      const ended = view.log.find((e: any) => e.what.type === "session-ended");
      assert.equal(ended.what.summary, "Good night.", "F6P3: the GM's words; what changed is in the session's sections");
      assert.match(JSON.stringify(view.log), /"type":"attended","name":"Wren","how":"here"/);
      // F6P1: kept out of session 2, she can't play in it.
      await cmd("open-2b-key", { type: "open-session" });
      await t0.call(`${run}/party/${adaId}/attendance`, loren, { method: "PUT", json: { how: "kept-out" } });
      await cmd("begin-2-key", { type: "begin-session" });
      const out = await t0.call(`${run}/sight/pings`, ada, { method: "POST", json: { at: { x: 1, y: 1 } } });
      assert.deepEqual([out.status, out.body.message], [422, "The GM has left you out of this session."]);
      assert.deepEqual((await t0.call("/me/campaigns/sessions", ada)).body.sessions.map((x: any) => [x.session, x.began, x.keptOut]), [[2, true, true]]);
      // F6P2: Let in during play; "Start new session" ends the running one, with its summary, and opens the next lobby.
      assert.equal((await t0.call(`${run}/party/${adaId}/attendance`, loren, { method: "PUT", json: { how: null } })).status, 200);
      assert.equal((await t0.call("/me/campaigns/sessions", ada)).body.sessions[0].keptOut, false, "let in");
      assert.equal((await cmd("start-3-key", { type: "open-session", summary: "Short night." })).status, 200);
      const third = (await t0.call(run, loren)).body;
      assert.deepEqual([third.state.status, third.state.lobby.session, third.state.lobby.open], ["between-sessions", 3, true]);
      assert.match(JSON.stringify(third.log.find((e: any) => e.what.type === "session-ended")), /Short night\./);
      // F6P3 (the old app's Sessions page): the latest first, with when each started and began, and their summaries.
      const listed = await t0.call(`${run}/sessions`, loren);
      assert.deepEqual(listed.body.sessions.map((x: any) => [x.session, !!x.beganAt, !!x.endedAt, x.gameTime]), [[3, false, false, 34200], [2, true, true, 34200], [1, true, true, 28800]]);
      assert.deepEqual(listed.body.sessions[2].sections, [
        { heading: "Time", lines: ["Day 1, 08:00 to Day 1, 09:30 (1 h 30 m of game time)."] },
        { heading: "Attendance", lines: ["Checked in: Wren."] },
      ]);
      assert.deepEqual([listed.body.sessions[2].notes, listed.body.sessions[1].notes], ["Good night.", "Short night."]);
      assert.deepEqual(listed.body.sessions[1].sections, [{ heading: "Time", lines: ["No game time passed (Day 1, 09:30)."] }], "let in again, she's no longer listed as sitting out");
      assert.equal((await t0.call(`${run}/sessions`, ada)).status, 422, "the GM's only");
    } finally {
      await t0.app.close();
      await s.drop();
    }
  });
}
