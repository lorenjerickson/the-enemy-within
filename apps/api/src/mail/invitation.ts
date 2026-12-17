import type { Mail } from "./mailer.ts";

const ROLE_WORDS: Record<string, string> = { player: "a player", gm: "a GM", spectator: "a spectator", admin: "an admin" };
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/** The invitation email, worded as docs/spec/g2-tasks.md has it (Loren, 2026-12-11: the GM's name, not their email). */
export function invitationMail(o: { to: string; gmName: string; roles: string[]; link: string }): Mail {
  const roles = list(o.roles.map((r) => ROLE_WORDS[r] ?? r));
  const subject = `${o.gmName} invited you to play`;
  const text = `${o.gmName} has invited you to join their table on Wanderlust as ${roles}.\n\n`
    + `Sign in with this email address: ${o.link}\n\nNo password needed: we'll email you a code each time.\n`;
  const html = `<p>${escape(o.gmName)} has invited you to join their table on Wanderlust as ${escape(roles)}.</p>`
    + `<p>Sign in with this email address: <a href="${escape(o.link)}">${escape(o.link)}</a></p>`
    + `<p>No password needed: we'll email you a code each time.</p>`;
  return { to: o.to, subject, text, html };
}

/** F3c: an invitation to play in a campaign, with its Join page (the account is made first if it's new). */
/** F6a1b: with the run they're invited to play in, and how their character comes, when the invitation names one. */
const HOW = { existing: "with one of your characters", new: "with a new character", either: "with one of your characters or a new one" } as const;
export function campaignInvitationMail(o: { to: string; gmName: string; campaignName: string; worldName: string; link: string; run?: { name: string; mode: keyof typeof HOW } }): Mail {
  const what = o.run ? `${o.run.name}, a run of ${o.campaignName} in ${o.worldName}, ${HOW[o.run.mode]}` : `${o.campaignName}, a campaign in ${o.worldName}`;
  const subject = `${o.gmName} invited you to play in ${o.run ? o.run.name : o.campaignName}`;
  const text = `${o.gmName} has invited you to play in ${what}, on Wanderlust.\n\n`
    + `Join here, signing in with this email address: ${o.link}\n\nNo password needed: we'll email you a code each time.\n`;
  const html = `<p>${escape(o.gmName)} has invited you to play in ${escape(what)}, on Wanderlust.</p>`
    + `<p>Join here, signing in with this email address: <a href="${escape(o.link)}">${escape(o.link)}</a></p>`
    + `<p>No password needed: we'll email you a code each time.</p>`;
  return { to: o.to, subject, text, html };
}

/** F6a1b: an invitation to watch a run (the account is made first if it's new, as a spectator). */
export function watchInvitationMail(o: { to: string; gmName: string; runName: string; campaignName: string; worldName: string; link: string }): Mail {
  const what = `${o.runName}, a run of ${o.campaignName} in ${o.worldName}`;
  const subject = `${o.gmName} invited you to watch ${o.runName}`;
  const text = `${o.gmName} has invited you to watch ${what}, on Wanderlust.\n\n`
    + `Watch here, signing in with this email address: ${o.link}\n\nNo password needed: we'll email you a code each time.\n`;
  const html = `<p>${escape(o.gmName)} has invited you to watch ${escape(what)}, on Wanderlust.</p>`
    + `<p>Watch here, signing in with this email address: <a href="${escape(o.link)}">${escape(o.link)}</a></p>`
    + `<p>No password needed: we'll email you a code each time.</p>`;
  return { to: o.to, subject, text, html };
}
