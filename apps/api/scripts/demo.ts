/**
 * `pnpm api:demo` (G2 task 13; G3 task 10 adds authoring; G4 task 10 a run; G6 task 9 media): the API on a fresh PostgreSQL database, called over HTTP with signed tokens (a key
 * made here stands in for Auth0's, so no one has to type a code), showing who gets in and what each is refused.
 * Needs `pnpm db:up`.
 */
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { io } from "socket.io-client";
import { gameClock, type DraftsChanged, type PlaybackFrame, type RunUpdate } from "@wanderlust/contracts";
import { rebuildCheck, type RunScope } from "@wanderlust/services";
import { Outbox } from "../src/mail/mailer.ts";
import { s3Objects, s3SettingsFromEnv } from "../src/media/s3.ts";
import { formatBytes } from "@wanderlust/contracts";
import { setUp } from "../tests/helpers.ts";

const db = await freshDatabase();
const repos = postgresRepositories(db.pool);
const outbox = new Outbox();
const storage = { ...(s3SettingsFromEnv() ?? { endpoint: "http://localhost:9100", region: "us-east-1", accessKeyId: "wanderlust-dev", secretAccessKey: "wanderlust-dev-secret" }), bucket: "wanderlust-media-demo" };
const objects = await s3Objects(storage, []);
const t = await setUp([], outbox, repos, undefined, undefined, objects);
const say = (s: string) => console.log(s);
const show = (what: string, r: { status: number; body: any }) =>
  say(`  ${what}: ${r.status}${r.body?.error ? ` ${r.body.error}${r.body.reason ? ` (${r.body.reason})` : ""}: ${r.body.message}` : ""}`);

try {
  say("Loren signs in for the first time (FIRST_ADMIN_EMAIL) on an empty server:");
  const loren = await t.token("email|loren", "loren@example.test");
  const me = (await t.call("/me", loren)).body;
  say(`  roles ${me.roles.join(", ")}; name ${me.name ?? "(none yet: the app asks)"}`);
  await t.call("/me/name", loren, { method: "PUT", json: { name: "Loren" } });
  const valdris = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body;
  say(`  made the world ${valdris.name}`);

  say("\nLoren invites Ash (a GM) and Sam (a spectator):");
  for (const [name, email, roles] of [["Ash", "ash@example.test", ["gm"]], ["Sam", "sam@example.test", ["spectator"]]] as const) {
    const inv = (await t.call("/invitations", loren, { method: "POST", json: { name, email, roles } })).body;
    say(`  ${email}: ${inv.sentAt ? "sent" : "not sent"}, "${outbox.sent.at(-1)?.subject}"`);
  }

  say("\nA stranger signs in (Auth0 checked their code, but nobody invited them):");
  show("GET /me", await t.call("/me", await t.token("email|zed", "zed@example.test")));

  const ash = await t.token("email|ash", "ash@example.test");
  const sam = await t.token("email|sam", "sam@example.test");
  const samId = (await t.call("/me", sam)).body.id;
  const ashfall = (await t.call("/worlds", ash, { method: "POST", json: { name: "Ashfall" } })).body;
  const world = await repos.scopes.prove(me.id, { worldId: valdris.id }, "gm");
  const run = await repos.scopes.createRun(await repos.scopes.createCampaign(world, "The Long Road"), "Session one");
  const spectators = `/worlds/${run.worldId}/campaigns/${run.campaignId}/runs/${run.runId}/spectators`;
  await t.call(`${spectators}/${samId}`, loren, { method: "PUT" });
  say("\nAsh made Ashfall; Loren admitted Sam to watch Session one. Then:");
  show("Loren asks for Ashfall's campaigns", await t.call(`/worlds/${ashfall.id}/campaigns`, loren));
  show("Ash asks for Valdris's campaigns", await t.call(`/worlds/${valdris.id}/campaigns`, ash));
  show("Sam (watching) asks for Valdris's campaigns as its GM", await t.call(`/worlds/${valdris.id}/campaigns`, sam));
  show("Sam tries to dismiss themself from the run", await t.call(`${spectators}/${samId}`, sam, { method: "DELETE" }));
  show("Loren, playing as a character, tries the same change", await t.call(`${spectators}/${samId}`, loren, { method: "DELETE", actingAs: "a-character" }));
  show("Loren tries to take their own GM role", await t.call(`/admin/users/${me.id}/roles/gm`, loren, { method: "DELETE" }));
  show("Loren tries to stop being the only admin", await t.call(`/admin/users/${me.id}/roles/admin`, loren, { method: "DELETE" }));
  show("Ash (a GM) tries to make themself admin", await t.call(`/admin/users/${(await t.call("/me", ash)).body.id}/roles/admin`, ash, { method: "PUT" }));
  show("A forged token (another key)", await t.call("/me", await t.token("email|loren", "loren@example.test", { key: t.otherKey })));

  say("\nG3, authoring: Loren opens Valdris's drafts on the live socket, then edits items over HTTP:");
  const base = `http://127.0.0.1:${(t.app.getHttpServer().address() as { port: number }).port}`;
  const live = io(base, { auth: { token: loren }, transports: ["websocket"], reconnection: false });
  await new Promise<void>((ok) => live.once("connect", () => ok()));
  const joined = await live.timeout(2000).emitWithAck("drafts.join", { worldId: valdris.id, campaignId: null });
  say(`  joined the drafts room: ${JSON.stringify(joined)}`);
  live.on("drafts.changed", (c: DraftsChanged) => say(`  ↳ socket: item ${c.ref.id.slice(0, 8)}… now at revision ${c.ref.revision}${c.removed ? " (removed)" : ""}`));
  const lamp = { name: "Lamp", type: "utility", description: "Burns for six hours.", image: null, value: 10, rarity: "mundane", quality: "common" };
  const made = (await t.call(`/worlds/${valdris.id}/items`, loren, { method: "POST", json: { fields: lamp } })).body;
  say(`  made "${made.fields.name}" at revision ${made.revision}`);
  const tabA = await t.call(`/worlds/${valdris.id}/items/${made.id}`, loren, { method: "PATCH", json: { fields: { value: 12 } }, ifMatch: 1 });
  say(`  tab A saves value 12 (based on revision 1): ${tabA.status}, now revision ${tabA.body.revision}`);
  show("tab B saves value 15, also based on revision 1", await t.call(`/worlds/${valdris.id}/items/${made.id}`, loren, { method: "PATCH", json: { fields: { value: 15 } }, ifMatch: 1 }));
  const v = (await t.call(`/worlds/${valdris.id}/versions`, loren, { method: "POST" })).body;
  say(`  published version ${v.number}`);
  const camp = (await t.call(`/worlds/${valdris.id}/campaigns`, loren, { method: "POST", json: { name: "The Enemy Within" } })).body;
  say(`  campaign "${camp.name}": pinned to version ${camp.pinnedVersion}, latest ${camp.latestVersion}`);
  const over = (await t.call(`/worlds/${valdris.id}/campaigns/${camp.id}/items/${made.id}`, loren, { method: "PATCH", json: { fields: { value: 30 } }, ifMatch: 0 })).body;
  const inWorld = (await t.call(`/worlds/${valdris.id}/items/${made.id}`, loren)).body;
  say(`  the campaign changes the lamp's value to ${over.fields.value} (${over.origin}); the world's stays ${inWorld.fields.value}`);
  const back = (await t.call(`/worlds/${valdris.id}/campaigns/${camp.id}/items/${made.id}/overlay`, loren, { method: "DELETE", ifMatch: over.revision })).body;
  say(`  reverted: ${back.fields.value} (${back.origin})`);
  show("Ash asks for Valdris's items", await t.call(`/worlds/${valdris.id}/items`, ash));
  const ashLive = io(base, { auth: { token: ash }, transports: ["websocket"], reconnection: false });
  await new Promise<void>((ok) => ashLive.once("connect", () => ok()));
  say(`  Ash tries to join Valdris's drafts on the socket: ${JSON.stringify(await ashLive.timeout(2000).emitWithAck("drafts.join", { worldId: valdris.id, campaignId: null }))}`);
  await new Promise((r) => setTimeout(r, 200));
  live.close();
  ashLive.close();

  say("\nG4, an event-sourced run: Loren starts a run in the campaign and watches its room on the socket:");
  const runs = `/worlds/${valdris.id}/campaigns/${camp.id}/runs`;
  const c1 = (await t.call(`/worlds/${valdris.id}/campaigns/${camp.id}/versions`, loren, { method: "POST", json: { note: "Ready for session zero" } })).body;
  say(`  first, campaign version ${c1.number} published ("${c1.note}"), on world version ${c1.worldVersion}: a run plays a published version`);
  const night = (await t.call(runs, loren, { method: "POST", json: { name: "Night at the inn" } })).body;
  say(`  made "${night.name}": ${night.state.status}, ${gameClock(night.state.gameTime)}, position ${night.position}`);
  const room = io(base, { auth: { token: loren }, transports: ["websocket"], reconnection: false });
  await new Promise<void>((ok) => room.once("connect", () => ok()));
  const address = { worldId: valdris.id, campaignId: camp.id, runId: night.id };
  await room.timeout(2000).emitWithAck("run.join", { ...address, since: night.position });
  room.on("run.update", (u: RunUpdate) => u.kind === "changes" &&
    say(`  ↳ socket: position ${u.position}, ${u.state.status}, ${gameClock(u.state.gameTime)}${u.added.map((e) => `; "${e.what.type}"`).join("")}`));
  let k = 0;
  const go = (command: unknown, key = `demo-key-${k++}`, as = loren) => t.call(`${runs}/${night.id}/commands`, as, { method: "POST", json: { idempotencyKey: key, command } });
  say(`  begin session: ${JSON.stringify((await go({ type: "begin-session" })).body)}`);
  say(`  advance the clock 90 minutes: ${JSON.stringify((await go({ type: "advance-clock", minutes: 90 })).body)}`);
  const roll = await go({ type: "roll", expression: "2d6+1", visibility: "gm" }, "demo-roll-key");
  say(`  roll 2d6+1, only the GM sees it: ${JSON.stringify(roll.body)}`);
  say(`  the same roll sent again (a double click): ${JSON.stringify((await go({ type: "roll", expression: "2d6+1", visibility: "gm" }, "demo-roll-key")).body)}`);
  show("begin session again", await go({ type: "begin-session" }));
  show("roll \"lots\"", await go({ type: "roll", expression: "lots", visibility: "open" }));
  say(`  end session: ${JSON.stringify((await go({ type: "end-session", summary: "They met the innkeeper." })).body)}`);
  await new Promise((r) => setTimeout(r, 200));
  const gmView = (await t.call(`${runs}/${night.id}`, loren)).body;
  say("  Loren's log, newest first:");
  for (const e of gmView.log) say(`    ${e.position}. ${e.what.type}${e.what.type === "rolled" ? ` ${e.what.expression}: ${e.what.dice.map((d: { rolled: number }) => d.rolled).join(" + ")} + ${e.what.modifier} = ${e.what.total}` : ""}${e.visibility === "gm" ? " (only you)" : ""}`);
  await t.call(`${runs}/${night.id}/spectators/${samId}`, loren, { method: "PUT" });
  const samView = (await t.call(`${runs}/${night.id}`, sam)).body;
  say(`  Sam, admitted to watch, sees: ${samView.log.map((e: { what: { type: string } }) => e.what.type).join(", ")}`);
  show("Sam tries to advance the clock", await go({ type: "advance-clock", minutes: 5 }, "demo-sam-key", sam));
  show("Ash asks for the run", await t.call(`${runs}/${night.id}`, ash));
  const lorenId = (await repos.accounts.byEmail("loren@example.test"))!.id;
  const scope = (await repos.scopes.prove(lorenId, address as never, "gm")) as unknown as RunScope;
  const check = await rebuildCheck(repos.runs, scope);
  say(`  rebuild check: replayed from nothing and from the snapshot at position ${check.snapshotAt}; matches the stored state: ${check.same}`);
  say("  Sam plays back the whole run at 16×:");
  const samRoom = io(base, { auth: { token: sam }, transports: ["websocket"], reconnection: false });
  await new Promise<void>((ok) => samRoom.once("connect", () => ok()));
  samRoom.on("playback.frame", (f: PlaybackFrame) => say(`    ${f.index} of ${f.total}: ${f.entry.what.type} (${f.state.status}, ${gameClock(f.state.gameTime)})`));
  const done = new Promise((ok) => samRoom.once("playback.ended", ok));
  await samRoom.timeout(2000).emitWithAck("playback.start", { ...address, span: { of: "whole-run" }, pace: "16x" });
  await done;
  room.close();
  samRoom.close();

  say("\nG6, media: Loren uploads a portrait to Valdris's library (the bytes go straight to object storage on a signed link):");
  const media = `/worlds/${valdris.id}/media`;
  const portrait = new Uint8Array(2048).fill(42);
  const ticket = (await t.call(`${media}/uploads`, loren, { method: "POST", json: { name: "Ada Lovelace.png", contentType: "image/png", bytes: portrait.byteLength, use: "portrait" } })).body;
  say(`  ticket for ${ticket.assetId}, valid until ${ticket.expiresAt}`);
  show("register before sending", await t.call(media, loren, { method: "POST", json: { assetId: ticket.assetId } }));
  say(`  PUT the bytes: ${(await fetch(ticket.url, { method: "PUT", headers: ticket.headers, body: portrait })).status}`);
  const ada = (await t.call(media, loren, { method: "POST", json: { assetId: ticket.assetId } })).body;
  say(`  registered: ${ada.name}, ${ada.kind}, ${formatBytes(ada.bytes)}, added by ${ada.createdBy}`);
  say(`  its viewing link gives the bytes: ${(await fetch(ada.url)).status}; the same address unsigned: ${(await fetch(ada.url.split("?")[0])).status}`);
  show("a 25 MB image", await t.call(`${media}/uploads`, loren, { method: "POST", json: { name: "Huge.png", contentType: "image/png", bytes: 25 * 2 ** 20, use: "map" } }));
  const locket = (await t.call(`/worlds/${valdris.id}/items`, loren, { method: "POST", json: { fields: { name: "Locket", type: "utility", description: "A portrait inside.", image: ada.id, value: 30, rarity: "uncommon", quality: "fine" } } })).body;
  say(`  the item ${locket.fields.name} takes it as its picture: ${locket.fields.image === ada.id}`);
  show("Ash asks for Valdris's media", await t.call(media, ash));
  const kept = await t.call(`${media}/${ada.id}`, loren, { method: "DELETE" });
  show("Loren removes the portrait", kept);
  say(`    used by: ${kept.body.details.usedBy.map((u: { name: string }) => u.name).join(", ")}`);
  const lorenScope = await repos.scopes.prove(lorenId, { worldId: valdris.id } as never, "gm");
  say(`  usage today: ${(await repos.usage.days(lorenScope)).map((d) => `${d.kind} ${d.count} (${formatBytes(d.bytes)})`).join(", ")}`);

  say("\nF1, versions and pins: Loren changes the world, publishes, and brings the change down to the campaign and its run:");
  const w = `/worlds/${valdris.id}`, cw = `${w}/campaigns/${camp.id}`;
  const lampNow = (await t.call(`${w}/items/${made.id}`, loren)).body;
  const inCampaign = (await t.call(`${cw}/items/${made.id}`, loren)).body;
  const own = await t.call(`${cw}/items/${made.id}`, loren, { method: "PATCH", json: { fields: { value: 40 } }, ifMatch: inCampaign.revision });
  say(`  first the campaign sets the lamp's value to ${own.body.fields.value}; then the world changes its value and description`);
  await t.call(`${w}/items/${made.id}`, loren, { method: "PATCH", json: { fields: { value: 20, description: "Burns for eight hours." } }, ifMatch: lampNow.revision });
  const w2 = (await t.call(`${w}/versions`, loren, { method: "POST", json: { note: "Better lamps" } })).body;
  say(`  world version ${w2.number} published ("${w2.note}")`);
  const cp = (await t.call(`${cw}/rebase-preview?to=${w2.number}`, loren)).body;
  say(`  the campaign's preview, ${cp.from} to ${cp.to}: ${cp.changes.map((c: { name: string; change: string; fields: string[] }) => `${c.change} ${c.name}${c.fields.length ? ` (${c.fields.join(", ")})` : ""}`).join("; ")}`);
  say(`    conflicts, the campaign's own kept: ${cp.conflicts.map((c: { name: string; fields: string[] }) => `${c.name} (${c.fields.join(", ")})`).join("; ")}`);
  await t.call(`${cw}/rebase`, loren, { method: "POST", json: { to: w2.number } });
  const seen = (await t.call(`${cw}/items/${made.id}`, loren)).body;
  say(`  updated: in the campaign the lamp is worth ${seen.fields.value} and "${seen.fields.description}"`);
  const c2 = (await t.call(`${cw}/versions`, loren, { method: "POST", json: { note: "On the new world version" } })).body;
  say(`  campaign version ${c2.number} published, on world version ${c2.worldVersion}`);
  const rp = (await t.call(`${runs}/${night.id}/rebase-preview?to=${c2.number}`, loren)).body;
  say(`  "${night.name}" plays version ${rp.from}; its preview to ${rp.to}: ${rp.changes.length} change(s), ${rp.conflicts.length} conflict(s)`);
  await t.call(`${runs}/${night.id}/rebase`, loren, { method: "POST", json: { to: c2.number } });
  const pin = (await t.call(`${runs}/${night.id}/pin`, loren)).body;
  const line = (await t.call(`${runs}/${night.id}`, loren)).body.log[0];
  say(`  updated: plays version ${pin.pinnedVersion}; its log's newest line, GM only: ${JSON.stringify(line.what)}`);
  await t.call(`${cw}/name`, loren, { method: "PUT", json: { name: "The Enemy Within (revised)" } });
  await t.call("/me/opened", loren, { method: "PUT", json: { worldId: valdris.id, campaignId: camp.id, runId: night.id } });
  const d = (await t.call("/dashboard", loren)).body;
  for (const dw of d.worlds) say(`  dashboard: ${dw.name}${dw.lastOpened ? " (last opened)" : ""}: ${dw.campaigns.map((dc: { name: string; lastOpened: boolean; runs: { name: string; pinnedVersion: number | null }[] }) =>
    `${dc.name}${dc.lastOpened ? " (last opened)" : ""} [${dc.runs.map((r) => `${r.name} v${r.pinnedVersion}`).join(", ")}]`).join("; ")}`);

  say("\nF2a: effects, the starter library and rules as sentences");
  const effects = (await t.call(`${w}/effects`, loren)).body as { id: string; fields: { name: string }; sentences: string[]; revision: number }[];
  say(`  the world's first look gives it the starter library: ${effects.length} conditions (${effects.slice(0, 4).map((e) => e.fields.name).join(", ")}…)`);
  const prone = effects.find((e) => e.fields.name === "Prone")!;
  say(`  Prone reads: ${prone.sentences.join(" ")}`);
  const life = { applySaveAttr: "", applySaveDc: 12, applySaveOutcome: "negates", saveAttr: "fortitude", saveDc: 13, saveWhen: "end", saveAction: false, endsOnDamage: false, endsOnAttack: false, endsOnTrigger: false, concentration: false, reapply: "refresh", stackLimit: 0 };
  const withering = (await t.call(`${w}/effects`, loren, { method: "POST", json: { fields: { name: "Withering", description: "A creeping rot.", duration: { n: 3, unit: "rounds" }, ...life, rules: [{ when: "hit_by_source", outcome: "add", dice: "1d6", type: "necrotic" }] } } })).body;
  say(`  written: ${withering.fields.name}: ${withering.sentences.join(" ")}`);
  const refused = await t.call(`${w}/effects`, loren, { method: "POST", json: { fields: { ...withering.fields, name: "Rot aura", rules: [{ when: "aura", radius: 10, who: "enemy", effect: "Nowhere" }] } } });
  say(`  a rule naming an effect that isn't there is refused (${refused.status}): ${refused.body.message}`);
  const w3 = (await t.call(`${w}/versions`, loren, { method: "POST", json: { note: "Effects" } })).body;
  await t.call(`${cw}/rebase`, loren, { method: "POST", json: { to: w3.number } });
  const proneHere = (await t.call(`${cw}/effects/${prone.id}`, loren)).body;
  const tuned = (await t.call(`${cw}/effects/${prone.id}`, loren, { method: "PATCH", json: { fields: { description: "Knocked flat in the mud." } }, ifMatch: proneHere.revision })).body;
  say(`  world version ${w3.number} published and the campaign updated to it; there, Prone is described "${tuned.fields.description}" (${tuned.origin})`);

  say("\nF2b: actions, built by interview and read as a player's card");
  const boltFields = { name: "Fire bolt", description: "A mote of flame.", kind: "action", seconds: 2, roll: "normal", attack: "+4", damage: "1d10", damageType: "fire",
    boosts: [], rollGrants: [], durationAmount: 1, durationUnit: "minute", rangeFt: 120, areaShape: "", areaFt: 0, saveDc: 99, saveAttr: "agility", saveHalf: true,
    areaLasts: false, areaAt: "", areaFires: "", targetWho: "enemy", targetCount: "one", targetN: 1, targets: "others", effects: [{ name: "Withering", on: "target" }] };
  const boltMade = (await t.call(`${w}/actions`, loren, { method: "POST", json: { fields: boltFields } })).body;
  say(`  written: ${boltMade.fields.name}: ${boltMade.card}`);
  const wrong = await t.call(`${w}/actions`, loren, { method: "POST", json: { fields: { ...boltFields, name: "Bad bolt", damage: "lots" } } });
  say(`  dice that aren't dice are refused (${wrong.status}): ${wrong.body.message}`);

  say("\nF2c: an item, complete: gear, and its own copies of effects and actions");
  const proneNow = ((await t.call(`${w}/effects`, loren)).body as { fields: { name: string } & Record<string, unknown> }[]).find((e) => e.fields.name === "Prone")!.fields;
  const ember = (await t.call(`${w}/items`, loren, { method: "POST", json: { fields: {
    name: "Ember sword", type: "weapon", description: "", image: null, value: 50, rarity: "uncommon", quality: "fine",
    damage: "1d8", attack: "+1", rangeFt: 5, hands: 1, slots: ["main hand"], durability: 90,
    effects: [{ from: "Prone", effect: { ...proneNow, name: "Knocked flat", saveAttr: "might" }, whenUnequipped: "ends" }],
    actions: [{ from: "", action: { ...boltFields, name: "Ember lash", rangeFt: 0, effects: [{ name: "Prone", on: "target" }] }, effects: [{ from: "Prone", effect: proneNow }] }],
  } } })).body;
  say(`  written: ${ember.fields.name}: ${ember.card}`);
  say(`  the copy was renamed, but which save it uses can't change: "${ember.fields.effects[0].effect.name}", save "${ember.fields.effects[0].effect.saveAttr || "none"}"`);

  say("\nF2d: creatures, the world's and a campaign's own, their references resolved in the campaign");
  const still = { value: 0, dist: "ft", per: "s" };
  const ratFields = { name: "Rat", type: "beast", description: "", height: 0.3, health: "1d4",
    attributes: { might: 3, intellect: 2, wisdom: 10, charisma: 2, fortitude: 8, sanity: 10, agility: 14 },
    movement: { walking: { value: 5, dist: "ft", per: "s" }, running: still, swimming: { value: 2, dist: "ft", per: "s" }, climbing: still, crawling: still, jumping: still, flying: still },
    image: null, tokenOverhead: null, tokenSide: null, equipment: { "main hand": ember.id }, effects: [{ from: "Prone", effect: { ...proneNow, name: "Low to the ground" } }], actions: [] };
  const rat = (await t.call(`${w}/creatures`, loren, { method: "POST", json: { fields: ratFields } })).body;
  say(`  the world's: ${rat.fields.name}: ${rat.card}`);
  const club = (await t.call(`${cw}/items`, loren, { method: "POST", json: { fields: { name: "Sewer club", type: "weapon", description: "", image: null, value: 1, rarity: "mundane", quality: "crude", damage: "1d6", slots: ["main hand"] } } })).body;
  const king = (await t.call(`${cw}/creatures`, loren, { method: "POST", json: { fields: { ...ratFields, name: "Sewer king", equipment: { "main hand": club.id } } } })).body;
  say(`  the campaign's own: ${king.fields.name} (${king.origin}), holding its own ${club.fields.name}`);
  const misfit = await t.call(`${w}/creatures/${rat.id}`, loren, { method: "PATCH", ifMatch: rat.revision, json: { fields: { equipment: { head: ember.id } } } });
  say(`  refused: ${misfit.body.message}`);


  say("\nF2e: a profession as a chain of ranks; removing a rank keeps the chain");
  const law = (await t.call(`${w}/professions`, loren, { method: "POST", json: { fields: { name: "Law Enforcement", description: "" }, firstRank: "Beat Cop" } })).body;
  const cop = ((await t.call(`${w}/ranks`, loren)).body as { id: string; fields: { name: string } }[]).find((r) => r.fields.name === "Beat Cop")!;
  const rankOf = (name: string, follows: string[], startsWith: string[] = []) =>
    ({ name, description: "", profession: law.id, follows, modifiers: [{ target: "attribute:intellect", value: "+1" }, { target: "damage", value: "1d4" }], startsWith, actions: [] });
  const det = (await t.call(`${w}/ranks`, loren, { method: "POST", json: { fields: rankOf("Detective", [cop.id], [ember.id]) } })).body;
  await t.call(`${w}/ranks`, loren, { method: "POST", json: { fields: rankOf("Inspector", [det.id]) } });
  say(`  ${law.fields.name}: ${(await t.call(`${w}/professions/${law.id}`, loren)).body.card}`);
  say(`  Detective: ${det.card}`);
  const loop = await t.call(`${w}/ranks/${cop.id}`, loren, { method: "PATCH", ifMatch: 1, json: { fields: { follows: [det.id] } } });
  say(`  refused: ${loop.body.message}`);
  await t.call(`${w}/ranks/${det.id}`, loren, { method: "DELETE", ifMatch: det.revision });
  say(`  Detective removed: ${(await t.call(`${w}/professions/${law.id}`, loren)).body.card}`);

  say("\nF2f: the scripts library: checked with the script language, never run; names unique case aside across the world");
  const scriptOf = (name: string, source: string) => ({ name, description: "", source });
  const vault = (await t.call(`${w}/scripts`, loren, { method: "POST", json: { fields: scriptOf("Open the vault", "game.doors['vault'].open = true\nrun('Sound the alarm')") } })).body;
  say(`  ${vault.fields.name}: ${vault.card}`);
  await t.call(`${w}/scripts`, loren, { method: "POST", json: { fields: scriptOf("Sound the alarm", "game.alarm = true") } });
  say(`  once Sound the alarm is written: ${(await t.call(`${w}/scripts/${vault.id}`, loren)).body.card}`);
  const twice = await t.call(`${w}/scripts`, loren, { method: "POST", json: { fields: scriptOf("open the VAULT", "") } });
  say(`  refused: ${twice.body.message}`);
  const broken = await t.call(`${w}/scripts/${vault.id}`, loren, { method: "PATCH", ifMatch: vault.revision, json: { fields: { source: "IF game.alarm\n  run('Sound the alarm')" } } });
  say(`  refused: ${broken.body.message}`);

  say("\nF3a: a campaign's characters: each over a creature, its own values on top, given back with null; what it can do, with where from");
  const gull = (await t.call(`${cw}/creatures`, loren, { method: "POST", json: { fields: { ...ratFields, name: "Dock gull", health: "1d4", equipment: { "main hand": club.id } } } })).body;
  const watch = (await t.call(`${cw}/professions`, loren, { method: "POST", json: { fields: { name: "The Watch", description: "" }, firstRank: "Watchman" } })).body;
  const watchman = ((await t.call(`${cw}/ranks`, loren)).body as { id: string; fields: { name: string; profession: string } }[]).find((r) => r.fields.profession === watch.id)!;
  await t.call(`${cw}/ranks/${watchman.id}`, loren, { method: "PATCH", ifMatch: 1, json: { fields: { modifiers: [{ target: "attribute:wisdom", value: "+2" }] } } });
  const pip = (await t.call(`${cw}/characters`, loren, { method: "POST", json: { fields: { name: "Pip", creature: gull.id, rank: watchman.id, own: { health: "2d4" } } } })).body;
  say(`  ${pip.fields.name}: ${pip.card}`);
  say(`  its wisdom: ${pip.abilities.attributes.find((a: { name: string }) => a.name === "Wisdom").value} (${pip.abilities.attributes.find((a: { name: string }) => a.name === "Wisdom").from.join("; ")})`);
  const given = (await t.call(`${cw}/characters/${pip.id}`, loren, { method: "PATCH", ifMatch: pip.revision, json: { fields: { own: { health: null } } } })).body;
  say(`  health given back to the ${gull.fields.name}: ${given.card}`);
  say(`  the world's characters: ${(await t.call(`${w}/characters`, loren)).status} (characters are a campaign's)`);

  say("\nF3b: a character's gear: the creature's until it's its own; stacks, capacity and hands checked, refused saying why");
  const itemIn = async (name: string, more: Record<string, unknown>) => (await t.call(`${cw}/items`, loren, { method: "POST", json: { fields: { name, type: "tool", description: "", image: null, value: 1, rarity: "mundane", quality: "common", ...more } } })).body;
  const pouch = await itemIn("Beak pouch", { type: "container", capacity: 1, slots: ["main hand"] });
  const buttons = await itemIn("Shiny button", { stackable: true, maxStack: 5 });
  const pipNow = (await t.call(`${cw}/characters/${pip.id}`, loren)).body;
  say(`  ${pipNow.fields.name}'s gear, from the ${gull.fields.name}: ${Object.entries(pipNow.gear).map(([slot, st]) => `${slot}: ${st ? (st as { item: string }).item === club.id ? club.fields.name : "?" : "empty"}`).join(", ")}`);
  const gearOf = (n: number) => ({ "main hand": { item: pouch.id, count: 1, contents: [{ item: buttons.id, count: n, contents: [] }] } });
  const filled = (await t.call(`${cw}/characters/${pip.id}`, loren, { method: "PATCH", ifMatch: pipNow.revision, json: { fields: { own: { gear: gearOf(5) } } } })).body;
  say(`  its own: a ${pouch.fields.name} in the main hand with ${filled.gear["main hand"].contents[0].count} ${buttons.fields.name}s`);
  const tooMany = await t.call(`${cw}/characters/${pip.id}`, loren, { method: "PATCH", ifMatch: filled.revision, json: { fields: { own: { gear: gearOf(6) } } } });
  say(`  refused: ${tooMany.body.message}`);

  say("\nF3c1: a campaign's players: the GM invites by email (the account is made if it's new), the email links to the Join page; they join");
  const cplayers = `${cw}/players`;
  const inviteAda = (await t.call(cplayers, loren, { method: "POST", json: { email: "ada@example.test", name: "Ada" } })).body;
  say(`  invited ${inviteAda.player.name}: ${inviteAda.player.status}; the email: "${outbox.sent.at(-1)!.subject}", linking ${inviteAda.player.link.replace(/^https?:\/\/[^/]+/, "")}`);
  const adaToken = await t.token("email|ada", "ada@example.test");
  const adaSees = (await t.call("/me/campaigns", adaToken)).body.campaigns[0];
  say(`  Ada's home page: ${adaSees.campaignName} in ${adaSees.worldName}, run by ${adaSees.gmName}: ${adaSees.status}`);
  await t.call(`/me/campaigns/${adaSees.campaignId}/join`, adaToken, { method: "POST", json: {} });
  const nowPlayers = (await t.call(cplayers, loren)).body.players;
  say(`  the Players tab: ${nowPlayers.map((p: { name: string; status: string }) => `${p.name} ${p.status}`).join(", ")}`);
  const cannotWithdraw = await t.call(`${cplayers}/${inviteAda.player.userId}`, loren, { method: "DELETE" });
  say(`  withdrawing her now, refused: ${cannotWithdraw.body.message}`);

  say("\nF3c2a: Ada makes her character: a creature the GM marked playable, her own Roll for health (once), a profession's first rank");
  await t.call(`${cw}/creatures`, loren, { method: "POST", json: { fields: { ...ratFields, name: "Harbour otter", health: "2d4", playable: true, equipment: { "main hand": null } } } });
  const adaMine = `${cw}/my-character`;
  const adaOptions = (await t.call(`${adaMine}/options`, adaToken)).body;
  say(`  she can start as: ${adaOptions.creatures.map((x: { name: string; health: string }) => `${x.name} (health ${x.health})`).join(", ")}; professions: ${adaOptions.professions.map((p: { name: string; firstRank: { name: string } | null }) => `${p.name}, starting as ${p.firstRank?.name}`).join("; ")}`);
  const otter = adaOptions.creatures[0];
  const adaRoll = (await t.call(`${adaMine}/roll`, adaToken, { method: "POST", json: { creature: otter.id } })).body.health;
  say(`  she presses Roll ${adaRoll.dice}: ${adaRoll.rolls.join(" + ")} = ${adaRoll.total} health`);
  const rerolled = await t.call(`${adaMine}/roll`, adaToken, { method: "POST", json: { creature: otter.id } });
  say(`  rolling again, refused: ${rerolled.body.message}`);
  const adaMade = (await t.call(adaMine, adaToken, { method: "POST", json: { name: "Marlow", creature: otter.id, profession: adaOptions.professions[0]?.id ?? null, description: "Sleek, whiskered, nosy.", background: "Ran messages along the quays.", image: null, tokenOverhead: null, tokenSide: null } })).body.character;
  say(`  made: ${adaMade.fields.name}, ${adaMade.card}`);
  say(`  the GM's Players tab: ${(await t.call(cplayers, loren)).body.players.map((p: { name: string; characterName: string | null }) => `${p.name} plays ${p.characterName}`).join(", ")}`);

  say("\nF3c2b: the Tavern: Marlow's short history; Ada changes what's hers, and can't add gear (the GM does)");
  const marlowNow = (await t.call(adaMine, adaToken)).body;
  say(`  history: ${marlowNow.history.map((h: { text: string }) => h.text).join("; ")}`);
  const renamed = (await t.call(adaMine, adaToken, { method: "PATCH", ifMatch: marlowNow.character.revision, json: { name: "Marlow Quayside", background: "Ran messages along the quays; now runs them for the Watch." } })).body.character;
  say(`  renamed ${renamed.fields.name}; background: "${renamed.fields.own.background}"`);
  const adding = await t.call(adaMine, adaToken, { method: "PATCH", ifMatch: renamed.revision, json: { gear: { "main hand": { item: club.id, count: 1, contents: [] } } } });
  say(`  adding a ${club.fields.name}, refused: ${adding.body.message}`);

  say("\nF3d1: a run's characters: the campaign's as the run has them (players' left out), changed or made in the run only, given back");
  await t.call(`${cw}/versions`, loren, { method: "POST", json: {} });
  const r3 = `${cw}/runs/${(await t.call(`${cw}/runs`, loren, { method: "POST", json: { name: "Harbour night" } })).body.id}`;
  const inRun3 = (await t.call(`${r3}/characters`, loren)).body as { id: string; revision: number; fields: { name: string } }[];
  say(`  in the run: ${inRun3.map((x) => x.fields.name).join(", ")} (Marlow is Ada's: not here until F7)`);
  const first3 = inRun3[0]!;
  const hurt3 = (await t.call(`${r3}/characters/${first3.id}`, loren, { method: "PATCH", ifMatch: first3.revision, json: { fields: { name: `${first3.fields.name}, limping` } } })).body;
  say(`  changed in the run: ${hurt3.fields.name} (${hurt3.origin}); the campaign's still reads ${(await t.call(`${cw}/characters/${first3.id}`, loren)).body.fields.name}`);
  const guard3 = (await t.call(`${r3}/characters`, loren, { method: "POST", json: { fields: { name: "Dock guard", creature: king.id, rank: null } } })).body;
  say(`  made in the run: ${guard3.fields.name} (${guard3.origin}); the campaign's characters: ${(await t.call(`${cw}/characters`, loren)).body.map((x: { fields: { name: string } }) => x.fields.name).join(", ")}`);
  const back3 = (await t.call(`${r3}/characters/${first3.id}/revert`, loren, { method: "POST", ifMatch: hurt3.revision, json: {} })).body;
  say(`  given back: ${back3.fields.name} (${back3.origin})`);

  say("\nF3d2: health in the run: the GM's Roll once, damage takes temporary first, the roster puts the living first");
  const rolled3 = (await t.call(`${r3}/characters/${guard3.id}/health/roll`, loren, { method: "POST", json: {} })).body.characters.find((x: { id: string }) => x.id === guard3.id).health;
  say(`  Roll ${rolled3.dice} for ${guard3.fields.name}: ${rolled3.rolls.join(" + ")}${rolled3.plus ? ` + ${rolled3.plus}` : ""} = ${rolled3.max} health`);
  say(`  rolling again, refused: ${(await t.call(`${r3}/characters/${guard3.id}/health/roll`, loren, { method: "POST", json: {} })).body.message}`);
  await t.call(`${r3}/characters/${guard3.id}/health`, loren, { method: "POST", json: { how: "temporary", amount: 2 } });
  const hit3 = (await t.call(`${r3}/characters/${guard3.id}/health`, loren, { method: "POST", json: { how: "damage", amount: 3 } })).body.characters.find((x: { id: string }) => x.id === guard3.id).health;
  say(`  2 temporary, then 3 damage: ${hit3.current} of ${hit3.max}, ${hit3.temporary} temporary`);
  const downed3 = (await t.call(`${r3}/characters/${guard3.id}/health`, loren, { method: "POST", json: { how: "damage", amount: 99 } })).body;
  say(`  the roster: ${downed3.characters.map((x: { name: string; down: boolean; health: { current: number } | null }) => `${x.name} ${x.health ? (x.down ? "down" : x.health.current) : "not rolled"}`).join(", ")}`);
  const up3 = (await t.call(`${r3}/characters/${guard3.id}/health`, loren, { method: "POST", json: { how: "restore" } })).body.characters.find((x: { id: string }) => x.id === guard3.id).health;
  say(`  restored: ${up3.current} of ${up3.max}`);

  say("\nF4a: maps: locations inside locations, levels above and below, a level's scale; a campaign's own level, and its change given back");
  const town4 = (await t.call(`${w}/locations`, loren, { method: "POST", json: { fields: { name: "Altdorf", description: "", parent: null } } })).body;
  const inn4 = (await t.call(`${w}/locations`, loren, { method: "POST", json: { fields: { name: "The Sleeping Dog", description: "", parent: town4.id } } })).body;
  const ground4 = (await t.call(`${w}/levels`, loren, { method: "POST", json: { fields: { name: "Taproom", location: inn4.id }, place: null } })).body;
  await t.call(`${w}/levels`, loren, { method: "POST", json: { fields: { name: "Cellar", location: inn4.id }, place: { next: ground4.id, side: "below" } } });
  await t.call(`${w}/levels`, loren, { method: "POST", json: { fields: { name: "Rooms", location: inn4.id }, place: { next: ground4.id, side: "above" } } });
  say(`  ${town4.fields.name} › ${inn4.fields.name}, levels bottom to top: ${(await t.call(`${w}/locations/${inn4.id}`, loren)).body.levels.map((l: { name: string }) => l.name).join(", ")}`);
  const now4 = (await t.call(`${w}/levels/${ground4.id}`, loren)).body;
  const scaled4 = (await t.call(`${w}/levels/${ground4.id}`, loren, { method: "PATCH", ifMatch: now4.revision, json: { fields: { pixelsPerFoot: 14 } } })).body;
  say(`  the Taproom's scale: a 5 ft circle 70 px across sets ${scaled4.fields.pixelsPerFoot} px per foot`);
  say(`  Altdorf inside The Sleeping Dog, refused: ${(await t.call(`${w}/locations/${town4.id}`, loren, { method: "PATCH", ifMatch: town4.revision, json: { fields: { parent: inn4.id } } })).body.message}`);
  say(`  removing The Sleeping Dog, refused: ${(await t.call(`${w}/locations/${inn4.id}`, loren, { method: "DELETE", ifMatch: inn4.revision })).body.message}`);
  await t.call(`${w}/versions`, loren, { method: "POST", json: {} });
  await t.call(`${cw}/pin`, loren, { method: "POST", json: {} });
  const attic4 = (await t.call(`${cw}/levels`, loren, { method: "POST", json: { fields: { name: "Attic", location: inn4.id }, place: null } })).body;
  say(`  the campaign's own ${attic4.fields.name} (${attic4.origin}); the campaign reads ${(await t.call(`${cw}/locations/${inn4.id}`, loren)).body.levels.map((l: { name: string }) => l.name).join(", ")}, the world ${(await t.call(`${w}/locations/${inn4.id}`, loren)).body.levels.map((l: { name: string }) => l.name).join(", ")}`);
  const here4 = (await t.call(`${cw}/levels/${ground4.id}`, loren)).body;
  const changed4 = (await t.call(`${cw}/levels/${ground4.id}`, loren, { method: "PATCH", ifMatch: here4.revision, json: { fields: { illumination: 0.3 } } })).body;
  const back4 = (await t.call(`${cw}/levels/${ground4.id}/overlay`, loren, { method: "DELETE", ifMatch: changed4.revision })).body;
  say(`  the Taproom dimmed to ${changed4.fields.illumination * 100}% in the campaign (${changed4.origin}), given back: ${back4.fields.illumination * 100}% (${back4.origin})`);

  say("\nF4b: structures: the Taproom's walls and a locked door, a wall broken in two, a way down to the Cellar and back; a busy level stays");
  const cellar4 = (await t.call(`${w}/locations/${inn4.id}`, loren)).body.levels.find((l: { name: string }) => l.name === "Cellar");
  const draw4 = (fields: Record<string, unknown>) => t.call(`${w}/structures`, loren, { method: "POST", json: { fields: { level: ground4.id, ...fields } } });
  const north4 = (await draw4({ kind: "wall", a: { x: 0, y: 0 }, b: { x: 30, y: 0 } })).body;
  await draw4({ kind: "wall", a: { x: 30, y: 0 }, b: { x: 30, y: 20 } });
  const door4 = (await draw4({ kind: "door", a: { x: 10, y: 20 }, b: { x: 15, y: 20 }, name: "Taproom door", locked: true, lockDc: 14 })).body;
  say(`  ${door4.fields.name}: ${door4.fields.locked ? "locked" : "unlocked"}, DC ${door4.fields.lockDc}`);
  const split4 = (await t.call(`${w}/structures/${north4.id}/break`, loren, { method: "POST", ifMatch: north4.revision, json: { at: { x: 12, y: 0.4 } } })).body;
  say(`  the north wall broken at 12 ft: ${split4.kept.fields.a.x}–${split4.kept.fields.b.x} ft and ${split4.made.fields.a.x}–${split4.made.fields.b.x} ft`);
  const stairs4 = (await draw4({ kind: "link", a: { x: 20, y: 5 }, b: { x: 25, y: 10 }, leadsTo: cellar4.id })).body;
  say(`  stairs to the ${stairs4.leadsToName}: a way back drawn there? ${stairs4.linkBack ? "yes" : "no"}`);
  await t.call(`${w}/structures`, loren, { method: "POST", json: { fields: { kind: "link", level: cellar4.id, a: { x: 2, y: 2 }, b: { x: 7, y: 7 }, leadsTo: ground4.id } } });
  say(`  after drawing the stairs up on the Cellar: ${(await t.call(`${w}/structures/${stairs4.id}`, loren)).body.linkBack ? "both ways" : "one way"}; the Taproom has ${(await t.call(`${w}/levels/${ground4.id}/structures`, loren)).body.length} pieces`);
  const level4 = (await t.call(`${w}/levels/${cellar4.id}`, loren)).body;
  say(`  removing the Cellar, refused: ${(await t.call(`${w}/levels/${cellar4.id}`, loren, { method: "DELETE", ifMatch: level4.revision })).body.message}`);

  say("\nF4c: the Taproom's rug (a tile), its hearth and a lantern's cone (lights), fog in the Cellar (a map effect)");
  const part4 = (path: string, fields: Record<string, unknown>) => t.call(`${w}/${path}`, loren, { method: "POST", json: { fields } });
  const rug4 = (await part4("tiles", { level: ground4.id, image: ada.id, x: 8, y: 6, width: 10, height: 6 })).body;
  say(`  a tile of ${ada.name}: ${rug4.fields.width} by ${rug4.fields.height} ft at (${rug4.fields.x}, ${rug4.fields.y}); the library says it's used by: ${(await t.call(`${media}/${ada.id}`, loren)).body.usedBy.map((u: { name: string }) => u.name).join(", ")}`);
  const hearth4 = (await part4("lights", { level: ground4.id, at: { x: 2, y: 10 }, radius: 25, flicker: true, name: "Hearth" })).body;
  const lantern4 = (await part4("lights", { level: ground4.id, kind: "cone", at: { x: 20, y: 2 }, angle: 90, spread: 45 })).body;
  say(`  ${hearth4.fields.name}: all round, ${hearth4.fields.radius} ft, flickers; the lantern: a ${lantern4.fields.spread}° cone facing ${lantern4.fields.angle}°`);
  const fog4 = (await part4("map-effects", { level: cellar4.id, look: "fog", intensity: 0.7 })).body;
  say(`  ${fog4.fields.look} over ${fog4.fields.area ? "part of" : "the whole of"} the Cellar at ${fog4.fields.intensity * 100}%`);
  say(`  a tile with no picture, refused: ${(await part4("tiles", { level: ground4.id, image: ground4.id, x: 0, y: 0, width: 1, height: 1 })).body.message}`);

  say("\nF4d: the Taproom's ambient sound (rain on the roof), a dripping tap, the GM's note and a bell to ring; a busy Cellar stays");
  const clip = new Uint8Array(1024).fill(7);
  const ticket4 = (await t.call(`${media}/uploads`, loren, { method: "POST", json: { name: "Rain.mp3", contentType: "audio/mpeg", bytes: clip.byteLength, use: "ambient" } })).body;
  await fetch(ticket4.url, { method: "PUT", headers: ticket4.headers, body: clip });
  const rain4 = (await t.call(media, loren, { method: "POST", json: { assetId: ticket4.assetId } })).body;
  const storm4 = (await part4("ambient", { level: ground4.id, name: "Rain on the roof", clips: [{ audio: rain4.id, mode: "loop" }] })).body;
  say(`  ${storm4.fields.name}: ${storm4.fields.clips.length} clip, looped, at ${storm4.fields.volume * 100}%`);
  const tap4 = (await part4("sounds", { level: cellar4.id, audio: rain4.id, at: { x: 3, y: 3 }, reach: 15, name: "Dripping tap" })).body;
  say(`  ${tap4.fields.name} in the Cellar, heard to ${tap4.fields.reach} ft; ${rain4.name} is used by: ${(await t.call(`${media}/${rain4.id}`, loren)).body.usedBy.map((u: { name: string }) => u.name).join(", ")}`);
  const note4 = (await part4("notes", { level: ground4.id, a: { x: 0, y: 0 }, b: { x: 8, y: 4 }, text: "The innkeeper keeps the cellar key under the bar." })).body;
  say(`  the GM's note: "${note4.fields.text}"`);
  const bell4 = (await t.call(`${w}/scripts`, loren, { method: "POST", json: { fields: { name: "Ring the bell", description: "", source: "game.bell = true" } } })).body;
  const ring4 = (await part4("controls", { level: ground4.id, label: "Ring", icon: "🔔", script: bell4.id })).body;
  say(`  a control along the ${ring4.fields.edge} edge: ${ring4.fields.icon} ${ring4.fields.label}, runs ${ring4.scriptName}`);
  const level4d = (await t.call(`${w}/levels/${cellar4.id}`, loren)).body;
  say(`  removing the Cellar, refused: ${(await t.call(`${w}/levels/${cellar4.id}`, loren, { method: "DELETE", ifMatch: level4d.revision })).body.message}`);

  say("\nF4e: two rats placed in the Taproom, the party's start by the door; a run's tokens start from them");
  const rat4 = (await part4("placements", { level: ground4.id, at: { x: 12, y: 6 }, creature: rat.id })).body;
  const rat4b = (await part4("placements", { level: ground4.id, at: { x: 14, y: 6 }, creature: rat.id, name: "The big one" })).body;
  say(`  placed: ${rat4.of} at ${rat4.fields.at.x},${rat4.fields.at.y} ft; ${rat4b.fields.name} (${rat4b.of})`);
  say(`  a placement of nothing, refused: ${(await part4("placements", { level: ground4.id, at: { x: 1, y: 1 } })).body.message}`);
  const start4 = (await part4("party-start", { level: ground4.id, a: { x: 0, y: 0 }, b: { x: 10, y: 5 } })).body;
  say(`  the party's start: ${start4.fields.a.x},${start4.fields.a.y} to ${start4.fields.b.x},${start4.fields.b.y} ft; a campaign's characters with no place of their own start there, two to a row`);
  say("\nF4f: spilt ale makes the floor slippery; a dormant fire pit; a lever that unlocks the door and sets off the pit");
  const ale4 = (await part4("terrain", { level: ground4.id, name: "Spilt ale", shape: { kind: "rect", a: { x: 2, y: 2 }, b: { x: 6, y: 5 } }, traits: ["slippery"] })).body;
  const pit4 = (await part4("hazards", { level: ground4.id, name: "Fire pit", shape: { kind: "circle", at: { x: 8, y: 8 }, radius: 3 }, look: "fire", start: "dormant", damage: "2d6", save: { ability: "Dexterity", dc: 13 } })).body;
  const lever4 = (await part4("triggers", { level: ground4.id, name: "Lever", shape: { kind: "thing", at: { x: 1, y: 1 } }, fires: ["interact"], steps: [{ do: "unlock-door", target: door4.id }, { do: "hazard-on", target: pit4.id }] })).body;
  say(`  ${ale4.fields.name}: ${ale4.fields.traits.join(", ")}; ${pit4.fields.name}: ${pit4.fields.start}, ${pit4.fields.damage}, ${pit4.fields.save.ability} ${pit4.fields.save.dc} to avoid`);
  say(`  ${lever4.fields.name}, on an Interact: ${lever4.stepNames.map((n: string, k: number) => `${lever4.fields.steps[k].do} ${n}`).join(", then ")}`);
  say(`  a tripwire to interact with, refused: ${(await part4("triggers", { level: ground4.id, shape: { kind: "line", a: { x: 0, y: 0 }, b: { x: 4, y: 0 } }, fires: ["interact"] })).body.message}`);


  say("\nF5a: a discovery on the lever and the rat, its spot in the Taproom; the GM's text stays the GM's");
  const clue5 = (await t.call(`${w}/discoveries`, loren, { method: "POST", json: { fields: { name: "Scratches by the lever", text: "Claw marks around the lever, fresh.", gmText: "The rats use it to open the cellar.", on: [{ kind: "trigger", id: lever4.id }, { kind: "creature", id: rat.id }] } } })).body;
  say(`  ${clue5.fields.name}: on ${clue5.on.map((o: { name: string; where: string | null }) => (o.where ? `${o.name} (${o.where})` : o.name)).join(" and ")}; the GM reads "${clue5.fields.gmText}"`);
  const spot5 = (await part4("discovery-spots", { level: ground4.id, at: { x: 2, y: 1 }, discovery: clue5.id })).body;
  say(`  its spot: ${spot5.fields.at.x},${spot5.fields.at.y} ft on the Taproom's map, the GM's marker until it's found`);
  say(`  a second spot, refused: ${(await part4("discovery-spots", { level: ground4.id, at: { x: 5, y: 5 }, discovery: clue5.id })).body.message}`);
  say(`  the rat's discoveries: ${(await t.call(`${w}/discoveries?on=${rat.id}`, loren)).body.map((d: { fields: { name: string } }) => d.fields.name).join(", ")}`);

  say("\nF5b: an objective for the party: clear the rats, completed by finding the scratches, with a reward");
  const quest5 = (await t.call(`${w}/objectives`, loren, { method: "POST", json: { fields: { name: "Rats in the cellar", text: "The innkeeper wants the rats gone.", gmText: "They come in through the lever.", deadline: { amount: 2, unit: "days" }, completedBy: [clue5.id], reward: { text: "A free room", discovery: null, script: bell4.id } } } })).body;
  say(`  ${quest5.fields.name}: for ${quest5.fields.party ? "the whole party" : "some"}, within ${quest5.fields.deadline.amount} ${quest5.fields.deadline.unit}; completed by revealing ${quest5.fields.completedBy.map((id: string) => quest5.names[id]).join(", ")}; reward "${quest5.fields.reward.text}", runs ${quest5.names[bell4.id]}`);
  say(`  for one character in a world, refused: ${(await t.call(`${w}/objectives`, loren, { method: "POST", json: { fields: { name: "Alone", party: false } } })).body.message}`);

  say("\nF5c: what finding the scratches gives: a rumour from the innkeeper, a feel for the cellar, the rats' errand");
  const clue5b = (await t.call(`${w}/discoveries/${clue5.id}`, loren)).body;
  const given5 = (await t.call(`${w}/discoveries/${clue5.id}`, loren, { method: "PATCH", ifMatch: clue5b.revision, json: { fields: { grants: [
    { kind: "assertion", subject: { kind: "creature", id: rat.id }, statement: "The rats work the [[Lever]] themselves.", holder: "The innkeeper", veracity: "rumor", to: "learners" },
    { kind: "modifier", target: "skill:stealth", value: "+1", lasts: { amount: 1, unit: "days" }, to: "learners" },
    { kind: "knowledge", place: { kind: "level", id: cellar4.id }, area: null, to: "learners" },
    { kind: "objective", objective: quest5.id, to: "party" },
  ] } } })).body;
  say(`  ${given5.fields.grants.length} grants: ${given5.fields.grants.map((g: { kind: string; to: string }) => `${g.kind} to ${g.to}`).join(", ")}; completes ${given5.completes.map((c: { name: string }) => c.name).join(", ")}`);
  say(`  a statement naming nothing here, refused: ${(await t.call(`${w}/discoveries/${clue5.id}`, loren, { method: "PATCH", ifMatch: given5.revision, json: { fields: { grants: [{ kind: "assertion", subject: null, statement: "Ask [[Nobody]].", holder: "", veracity: "truth", to: "learners" }] } } })).body.message}`);

  say("\nF5d: how the scratches are found: coming near the rats, on Perception bands");
  const lie5 = (await t.call(`${w}/discoveries`, loren, { method: "POST", json: { fields: { name: "Just a draught", on: [{ kind: "creature", id: rat.id }],
    paths: [{ kind: "proximity", feet: 10, check: { roll: "skill:perception", from: 1, to: 11 } }] } } })).body;
  const clue5c = (await t.call(`${w}/discoveries/${clue5.id}`, loren)).body;
  await t.call(`${w}/discoveries/${clue5.id}`, loren, { method: "PATCH", ifMatch: clue5c.revision, json: { fields: { on: [{ kind: "creature", id: rat.id }], paths: [{ kind: "proximity", feet: 10, check: { roll: "skill:perception", from: 12, to: null } }] } } });
  const bands5 = (await t.call(`${w}/discoveries/checks?at=${rat.id}`, loren)).body;
  say(`  ${bands5.map((c: { roll: string; bands: { from: number; to: number | null; discovery: { name: string } }[] }) => `${c.roll}: ${c.bands.map((b) => `${b.from}${b.to === null ? "+" : `-${b.to}`} ${b.discovery.name}`).join(", ")}`).join("; ")}`);
  say(`  an overlapping band, refused: ${(await t.call(`${w}/discoveries/${lie5.id}`, loren, { method: "PATCH", ifMatch: lie5.revision, json: { fields: { paths: [{ kind: "proximity", feet: 10, check: { roll: "skill:perception", from: 1, to: 14 } }] } } })).body.message}`);

  say("\nF5e1: revealing by hand in the harbour run: the dock guard's tip, the errand it gives and completes");
  const tip6 = (await t.call(`${r3}/discoveries`, loren, { method: "POST", json: { fields: { name: "The smugglers' bell", grants: [
    { kind: "assertion", subject: null, statement: "They ring twice at low tide.", holder: "The dock guard", veracity: "rumor", to: "learners" },
  ] } } })).body;
  const watch6 = (await t.call(`${r3}/objectives`, loren, { method: "POST", json: { fields: { name: "Watch the tide", completedBy: [tip6.id] } } })).body;
  await t.call(`${r3}/objectives/${watch6.id}/assign`, loren, { method: "POST", json: { to: null } });
  const shown6 = (await t.call(`${r3}/discoveries/${tip6.id}/reveals`, loren, { method: "POST", json: { to: [first3.id, guard3.id], revealer: guard3.id, how: "npc" } })).body;
  say(`  revealed to ${shown6.to.map((c: { name: string }) => c.name).join(" and ")}: ${shown6.given.map((g: { grant: { kind: string }; to: unknown[] }) => `${g.grant.kind} to ${g.to.length}`).join(", ")}; ${watch6.fields.name} is now ${(await t.call(`${r3}/objectives/${watch6.id}/state`, loren)).body.state}`);
  await t.call(`${r3}/reveals/${shown6.id}/retract`, loren, { method: "POST", json: { from: [guard3.id] } });
  say(`  taken back from the guard; ${first3.fields.name} still knows ${(await t.call(`${r3}/characters/${first3.id}/learned`, loren)).body.map((v: { discovery: { name: string } }) => v.discovery.name).join(", ")}`);

  say("\nF5e2: a check in the run: asking the dock guard about the bell, on Persuasion bands");
  const lie7 = (await t.call(`${r3}/discoveries`, loren, { method: "POST", json: { fields: { name: "Nobody rings it", paths: [{ kind: "npc", character: guard3.id, check: { roll: "skill:persuasion", from: 1, to: 9 } }] } } })).body;
  const truth7 = (await t.call(`${r3}/discoveries`, loren, { method: "POST", json: { fields: { name: "The harbourmaster rings it", paths: [{ kind: "npc", character: guard3.id, check: { roll: "skill:persuasion", from: 10, to: null } }] } } })).body;
  const roll7 = (await t.call(`${r3}/checks/roll`, loren, { method: "POST", json: { at: guard3.id, roll: "skill:persuasion", character: first3.id } })).body;
  say(`  ${roll7.name} rolled ${roll7.total} (${roll7.d20}${roll7.modifier >= 0 ? "+" : ""}${roll7.modifier}): ${roll7.revealed ? `revealed ${roll7.revealed.name}` : "nothing"} (bands: ${lie7.fields.name} 1-9, ${truth7.fields.name} 10+)`);
  say(`  again, refused: ${(await t.call(`${r3}/checks/roll`, loren, { method: "POST", json: { at: guard3.id, roll: "skill:persuasion", character: first3.id } })).body.message}`);

  say("\nF6a1: Ada's character joins a run from her Tavern, and leaves it; one run at a time");
  await t.call(`${cw}/versions`, loren, { method: "POST", json: {} });
  const r6 = (await t.call(`${cw}/runs`, loren, { method: "POST", json: { name: "The first night" } })).body.id;
  const r6b = (await t.call(`${cw}/runs`, loren, { method: "POST", json: { name: "Another night" } })).body.id;
  const joined6 = (await t.call(`${adaMine}/runs/${r6}/join`, adaToken, { method: "POST", json: {} })).body;
  say(`  her runs: ${joined6.runs.map((r: { name: string; mine: boolean }) => `${r.name}${r.mine ? " (hers)" : ""}`).join(", ")}`);
  say(`  joining another, refused: ${(await t.call(`${adaMine}/runs/${r6b}/join`, adaToken, { method: "POST", json: {} })).body.message}`);
  const party6 = (await t.call(`${cw}/runs/${r6}/party`, loren)).body.members;
  say(`  the GM's party: ${party6.map((m: { character: { name: string }; player: string }) => `${m.character.name} (${m.player})`).join(", ")}`);
  await t.call(`${adaMine}/leave`, adaToken, { method: "POST", json: {} });
  say(`  she leaves; the party now: ${(await t.call(`${cw}/runs/${r6}/party`, loren)).body.members.length} characters`);
} finally {
  await t.app.close();
  await db.drop();
}
