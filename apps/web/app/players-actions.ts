"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api } from "../lib/api";
import type { BringCharacter, ChangeMyCharacter, MakeCharacter, MyCharacter, MyRuns, MySession, Party } from "@wanderlust/contracts";
import type { Outcome } from "./actions";

/** F3c1's server actions: the GM invites and withdraws a campaign's players; a player joins a campaign. */
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const playersPath = (w: string, c: string) => `/worlds/${w}/campaigns/${c}/players`;

export async function invitePlayer(w: string, c: string, _: Outcome, f: FormData): Promise<Outcome> {
  const email = text(f, "email"), name = text(f, "name");
  if (!email) return { error: "Please enter their email address." };
  const run = text(f, "run"), mode = text(f, "mode");
  if (run.startsWith("watch:")) {
    const w2 = await (await api()).inviteWatcher(w, c, run.slice(6), { email, ...(name ? { name } : {}) });
    if (!w2.ok) return { error: w2.error.error === "invalid" ? "Please check the email address." : w2.error.message };
    return { done: w2.value.sent ? `Invited ${name || email} to watch. The email is on its way.` : `Invited ${name || email} to watch, but the email didn't go out: they'll see the run on their home page.` };
  }
  const to = run ? { run: { id: run, mode: (mode === "existing" || mode === "new" ? mode : "either") as "existing" | "new" | "either" } } : {};
  const r = await (await api()).world(w).campaign(c).players.invite({ email, ...(name ? { name } : {}), ...to });
  if (!r.ok) return { error: r.error.error === "invalid" ? "Please check the email address." : r.error.message };
  revalidatePath(playersPath(w, c));
  const who = r.value.player.name ?? r.value.player.email;
  return { done: r.value.sent ? `Invited ${who}. The email is on its way.` : `Invited ${who}, but the email didn't go out: share their Join link below.` };
}

/** C1c: the GM approves a player's character, from the campaign's Characters. */
export async function approveCharacter(w: string, c: string, _: Outcome, f: FormData): Promise<Outcome> {
  const r = await (await api()).world(w).campaign(c).players.approve(text(f, "userId"));
  if (!r.ok) return { error: r.error.message };
  revalidatePath(`/worlds/${w}/campaigns/${c}/characters`);
  return { done: "Approved." };
}

export async function withdrawPlayer(w: string, c: string, _: Outcome, f: FormData): Promise<Outcome> {
  const r = await (await api()).world(w).campaign(c).players.withdraw(text(f, "userId"));
  if (!r.ok) return { error: r.error.message };
  revalidatePath(playersPath(w, c));
  return {};
}

export async function joinCampaign(c: string, _: Outcome, _f: FormData): Promise<Outcome> {
  const r = await (await api()).joinCampaign(c);
  if (!r.ok) return { error: r.error.error === "not-found" ? "There's no invitation to this campaign for you." : r.error.message };
  revalidatePath("/");
  redirect(`/join/${c}`);
}

/** F3c2a: the player's Roll and making their character (the answer, or the API's message for the screen). */
export type Made<T> = { ok: true; value: T } | { ok: false; message: string };
export async function rollHealth(w: string, c: string, creature: string): Promise<Made<MyCharacter>> {
  const r = await (await api()).world(w).campaign(c).myCharacter.roll(creature);
  return r.ok ? r : { ok: false, message: r.error.message };
}
export async function makeCharacter(w: string, c: string, choices: MakeCharacter): Promise<Made<MyCharacter>> {
  const r = await (await api()).world(w).campaign(c).myCharacter.make(choices);
  if (!r.ok) return { ok: false, message: r.error.message };
  revalidatePath(`/join/${c}`);
  return r;
}

/** F6a1b: the player brings one of their Tavern characters into this campaign. */
export async function bringCharacter(w: string, c: string, choice: BringCharacter): Promise<Made<MyCharacter>> {
  const r = await (await api()).world(w).campaign(c).myCharacter.bring(choice);
  if (!r.ok) return { ok: false, message: r.error.message };
  revalidatePath(`/join/${c}`);
  return r;
}

/** F3c2b: the player changes what's theirs on their character (the answer, or the API's message for the screen). */
export async function changeMyCharacter(w: string, c: string, revision: number, change: ChangeMyCharacter): Promise<Made<MyCharacter>> {
  const r = await (await api()).world(w).campaign(c).myCharacter.change(revision, change);
  if (!r.ok) return { ok: false, message: r.error.error === "conflict" ? "It changed since you opened it (perhaps your GM changed it). Reload to see it, then make your changes again." : r.error.message };
  revalidatePath(`/tavern/${c}`);
  revalidatePath("/tavern");
  return r;
}

/** F6a1: the player's character joins a run of the campaign, or leaves the one it's in (the API's message if refused). */
export async function joinRun(w: string, c: string, runId: string): Promise<Made<MyRuns>> {
  const r = await (await api()).world(w).campaign(c).myCharacter.join(runId);
  if (!r.ok) return { ok: false, message: r.error.message };
  revalidatePath(`/tavern/${c}`);
  revalidatePath("/tavern");
  return r;
}
export async function leaveRun(w: string, c: string): Promise<Made<MyRuns>> {
  const r = await (await api()).world(w).campaign(c).myCharacter.leave();
  if (!r.ok) return { ok: false, message: r.error.message };
  revalidatePath(`/tavern/${c}`);
  revalidatePath("/tavern");
  return r;
}

/** F6P1: the player's lobby or play page is open (checked every few seconds, as the old app's pages did). */
export async function imHere(w: string, c: string, runId: string): Promise<Made<Party>> {
  const r = await (await api()).world(w).campaign(c).myCharacter.presence(runId);
  return r.ok ? r : { ok: false, message: r.error.message };
}

/** F6P1: the sessions waiting for the player's characters (for the join prompt). */
export async function mySessions(): Promise<MySession[]> {
  const r = await (await api()).mySessions();
  return r.ok ? r.value.sessions : [];
}
