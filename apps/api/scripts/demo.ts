/**
 * `pnpm api:demo` (G2 task 13): the API on a fresh PostgreSQL database, called over HTTP with signed tokens (a key
 * made here stands in for Auth0's, so no one has to type a code), showing who gets in and what each is refused.
 * Needs `pnpm db:up`.
 */
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { Outbox } from "../src/mail/mailer.ts";
import { setUp } from "../tests/helpers.ts";

const db = await freshDatabase();
const repos = postgresRepositories(db.pool);
const outbox = new Outbox();
const t = await setUp([], outbox, repos);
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
} finally {
  await t.app.close();
  await db.drop();
}
