"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Accepted, AskedRoll, Command, Declare, GiveCommand, LiveView, MyRolls, RunAddress, RollAnswer, Sight, Party } from "@wanderlust/contracts";
import { api } from "../lib/api";
import type { Outcome } from "./actions";

/** The run screens' server actions (G4): each goes through the typed client with the person's token. */
export type Done = { ok: true; value: Accepted } | { ok: false; message: string };

/** Sends a command with the key the page chose for that click, so a double click or a retry records once (EV9). */
export async function doCommand(run: RunAddress, command: Command, key: string): Promise<Done> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).do(command, { key });
  if (r.ok) return r;
  return { ok: false, message: r.error.error === "invalid" ? "Please check what you entered." : r.error.message };
}

/** F6a2: the GM plays for an absent player this session, keeps them out, or undoes it. */
export async function setAttendance(run: RunAddress, userId: string, how: "played-for" | "kept-out" | null): Promise<{ ok: boolean; message?: string }> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).attend(userId, how);
  return r.ok ? { ok: true } : { ok: false, message: r.error.message };
}

/** F6P1: the run's party for its GM, with who's present now (asked again every few seconds while the lobby is open). */
export async function partyNow(run: RunAddress): Promise<Party | null> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).party();
  return r.ok ? r.value : null;
}

/** The run's GM lets an account with the spectator role watch the run, or stops them (bound with the run). */
export async function admitSpectator(run: RunAddress, _: Outcome, form: FormData): Promise<Outcome> {
  const userId = String(form.get("userId") ?? "");
  if (!userId) return { error: "Choose who may watch." };
  const r = await (await api()).admitSpectator(run.worldId, run.campaignId!, run.runId, userId);
  if (!r.ok) return { error: r.error.message };
  revalidatePath(`/play/${run.worldId}/${run.campaignId}/${run.runId}`);
  return {};
}
export async function dismissSpectator(run: RunAddress, userId: string, _: Outcome): Promise<Outcome> {
  const r = await (await api()).dismissSpectator(run.worldId, run.campaignId!, run.runId, userId);
  if (!r.ok) return { error: r.error.message };
  revalidatePath(`/play/${run.worldId}/${run.campaignId}/${run.runId}`);
  return {};
}

/** New run (bound with the world and campaign): its page is next. */
export async function newRun(w: string, c: string, _: Outcome, form: FormData): Promise<Outcome> {
  const r = await (await api()).world(w).campaign(c).newRun(String(form.get("name") ?? ""));
  if (!r.ok) return { error: r.error.error === "invalid" ? "Give the run a name." : r.error.message };
  redirect(`/play/${w}/${c}/${r.value.id}`);
}

/** F6b2: what this viewer sees of the run's map now (the play screen refreshes it on every live change). */
export async function sightOf(run: RunAddress, as?: string, playing?: string, acting?: string): Promise<Sight | null> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).sight(as, playing, acting);
  return r.ok ? r.value : null;
}

/** F6b2: walks a token to a spot on the map. */
export async function moveToken(run: RunAddress, token: string, to: { x: number; y: number }, playing?: string, running?: boolean, acting?: string): Promise<{ ok: true; value: Sight } | { ok: false; message: string }> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).moveToken(token, to, playing, running, acting);
  return r.ok ? { ok: true, value: r.value } : { ok: false, message: r.error.message };
}

/** One of the system's own events, declared for the viewer's character. */
export async function declareEvent(run: RunAddress, what: Declare, playing?: string, acting?: string): Promise<{ ok: true; value: Sight } | { ok: false; message: string }> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).declare(what, playing, acting);
  return r.ok ? { ok: true, value: r.value } : { ok: false, message: r.error.message };
}

/** The run's own things and the commands on them; and giving one. */
export async function liveOf(run: RunAddress, playing?: string): Promise<LiveView | null> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).live(playing);
  return r.ok ? r.value : null;
}
export async function giveCommand(run: RunAddress, what: GiveCommand, playing?: string): Promise<{ ok: true; value: LiveView } | { ok: false; message: string }> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).command(what, playing);
  return r.ok ? { ok: true, value: r.value } : { ok: false, message: r.error.message };
}

/** An encounter: started, planned, played and ended. */
export async function encounterDo(run: RunAddress, what: string, playing?: string, acting?: string): Promise<{ ok: true; value: Sight } | { ok: false; message: string }> {
  if (!/^(encounter\/[a-z-]+|plan\/[\w-]+\/remove|ties\/[\w-]+\/[\w%.~-]+)$/.test(what)) return { ok: false, message: "That can't be done." };
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).encounter(what, playing, acting);
  return r.ok ? { ok: true, value: r.value } : { ok: false, message: r.error.message };
}

/** F6P9: the GM places a party character inside the green start area (the old "Place the party"). */
export async function placeCharacter(run: RunAddress, character: string, at: { x: number; y: number }): Promise<{ ok: true; value: Sight } | { ok: false; message: string }> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).placeCharacter(character, at);
  return r.ok ? { ok: true, value: r.value } : { ok: false, message: r.error.message };
}

/** F6P8: the GM puts a token down at once (the old hold and drag: no route, no traps). */
export async function putToken(run: RunAddress, token: string, to: { x: number; y: number }): Promise<{ ok: true; value: Sight } | { ok: false; message: string }> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).putToken(token, to);
  return r.ok ? { ok: true, value: r.value } : { ok: false, message: r.error.message };
}

/** F6b4b: ping a spot on the level shown (a player only where their character can see). */
export async function pingSpot(run: RunAddress, at: { x: number; y: number }, playing?: string, acting?: string): Promise<{ ok: true; value: Sight } | { ok: false; message: string }> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).ping(at, playing, acting);
  return r.ok ? { ok: true, value: r.value } : { ok: false, message: r.error.message };
}

/** F6b4a: answer "Go to …?" on a level link (a player for their own character; F6P8: the GM for the token they act as). */
export async function answerLink(run: RunAddress, offer: string, go: boolean, playing?: string, acting?: string): Promise<{ ok: true; value: Sight } | { ok: false; message: string }> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).answerLink(offer, go, playing, acting);
  return r.ok ? { ok: true, value: r.value } : { ok: false, message: r.error.message };
}

/** A roll one of the system's rules waits for: made, or dropped by the GM. */
export async function answerRoll(run: RunAddress, roll: string, how: "roll" | "drop", playing?: string, acting?: string): Promise<{ ok: true; value: RollAnswer } | { ok: false; message: string }> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).answerRoll(roll, how, playing, acting);
  return r.ok ? { ok: true, value: r.value } : { ok: false, message: r.error.message };
}

/** F6b3: the GM settles a held walk: carry on, stop there, or step in with a note. */
export async function settleHold(run: RunAddress, hold: string, how: "carry-on" | "stop" | "step-in", note = ""): Promise<{ ok: true; value: Sight } | { ok: false; message: string }> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).settleHold(hold, { how, note });
  return r.ok ? { ok: true, value: r.value } : { ok: false, message: r.error.message };
}

/** F6c1: the GM asks a character for a roll on the spot (a check or a save), blind or not. */
/** F6c2: the mode an ask starts on (the system's, from what grants one). */
export async function rollPreset(run: RunAddress, character: string, roll: string): Promise<"normal" | "advantage" | "disadvantage"> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).rolls.preset(character, roll);
  return r.ok ? r.value.mode : "normal";
}
export async function askRoll(run: RunAddress, body: { character: string; roll: string; dc: number | null; blind: boolean; mode: "normal" | "advantage" | "disadvantage" }): Promise<{ ok: true } | { ok: false; message: string }> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).rolls.ask(body);
  return r.ok ? { ok: true } : { ok: false, message: r.error.message };
}
/** F6c1: every roll asked, for the GM. */
export async function rollsAsked(run: RunAddress): Promise<AskedRoll[] | null> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).rolls.list();
  return r.ok ? r.value : null;
}
/** F6c1: the roll a player is asked for now (the GM's too, playing as one). */
export async function myRolls(run: RunAddress, playing?: string): Promise<MyRolls | null> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).rolls.mine(playing);
  return r.ok ? r.value : null;
}
export async function rollMine(run: RunAddress, request: string, playing?: string): Promise<{ ok: true; value: MyRolls } | { ok: false; message: string }> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).rolls.roll(request, playing);
  return r.ok ? { ok: true, value: r.value } : { ok: false, message: r.error.message };
}
export async function closeMine(run: RunAddress, request: string, playing?: string): Promise<{ ok: true; value: MyRolls } | { ok: false; message: string }> {
  const r = await (await api()).world(run.worldId).campaign(run.campaignId!).run(run.runId).rolls.close(request, playing);
  return r.ok ? { ok: true, value: r.value } : { ok: false, message: r.error.message };
}
