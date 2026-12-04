"use server";

import type { SessionId, UserId } from "@tew/domain";
import { revalidatePath } from "next/cache";
import { passTimeForEffects } from "../../(play)/play/workOutRound";
import { exposureOverTime } from "../../(play)/play/areas";
import { redirect } from "next/navigation";
import { requireGm, setActingAs } from "@/lib/auth";
import { cleanAnswers, type ScriptAnswers } from "@/lib/scriptPrompt";
import { fireTriggers, tryGameScript, type ScriptResult } from "@/lib/game";
import { restStrain } from "@/lib/db/effects";
import { getGmLevelId } from "@/lib/levels";
import { currentScope, services } from "@/lib/services";
import { endSession as end, startSession as start } from "@/lib/sessionLog";
import { playChanged } from "@/lib/playChanged";

/** Runs a console script; `answers` are the GM's choices so far for its select() prompts. */
export async function runScript(source: string, answers: ScriptAnswers = []): Promise<ScriptResult> {
  await requireGm();
  const result = tryGameScript(source, getGmLevelId(), cleanAnswers(answers)); // the console works on the map the GM has loaded (normally the party's)
  playChanged();
  revalidatePath("/campaign/characters");
  revalidatePath("/sessions", "layout");
  return result;
}

/** Moves game time forward by this many minutes. */
export async function advanceTime(minutes: number) {
  await requireGm();
  const step = Math.max(0, Number(minutes) || 0);
  services.calendar.advance(currentScope(), step);
  passTimeForEffects(step); // effects (Poisoned…) tick a round per 6 s out of an encounter
  exposureOverTime(step); // and lingering harm (still burning…) lands again, less each 6 s
  fireTriggers(); // e.g. ON timer.expired
  revalidatePath("/", "layout");
}

/** A rest for everyone: an hour (short) or eight (long) passes, and strain drains (short: 1 point per attribute; long: all but 1). */
export async function takeRest(kind: "short" | "long") {
  await requireGm();
  const minutes = kind === "short" ? 60 : 480;
  services.calendar.advance(currentScope(), minutes);
  passTimeForEffects(minutes);
  exposureOverTime(minutes);
  restStrain(kind === "short" ? "short" : "long");
  services.gameSessions.log(currentScope(), `The party takes a ${kind} rest (${kind === "short" ? "1 hour" : "8 hours"}): strain eases.`);
  fireTriggers();
  revalidatePath("/", "layout");
}

/** Cancels a waiting trigger, or clears one from the list. */
export async function removeTrigger(id: number) {
  await requireGm();
  services.scriptState.deleteTrigger(currentScope(), Number(id));
  revalidatePath("/sessions", "layout");
}

/** Starts a new session (ending the running one) and opens it. */
export async function startSession() {
  await requireGm();
  const id = start();
  redirect(`/sessions/${id}`);
}

/** The GM begins play: the lobby closes. */
export async function beginSession(id: number) {
  await requireGm();
  services.gameSessions.begin(currentScope(), Number(id) as SessionId);
  redirect("/play");
}

/** Ends a session; its summary is written from what changed during it. */
export async function endSession(id: number) {
  await requireGm();
  end(Number(id));
  redirect("/sessions");
}

/** The GM adds an absent player to the session to play for them ("gm"), keeps someone out ("removed"), or undoes it. */
export async function setMember(sessionId: number, userId: number, status: "gm" | "removed" | null) {
  await requireGm();
  services.gameSessions.setMember(currentScope(), Number(sessionId) as SessionId, Number(userId) as UserId, status === "gm" || status === "removed" ? status : null);
  if (status !== "gm") await setActingAs(null); // no longer theirs to play
  revalidatePath("/sessions");
  playChanged();
}

/**
 * In the game, the GM acts as a token (null: back to being the GM): a creature they play, an absent player's character
 * (they play that player), or a present player's (they watch: see what that player sees, do nothing).
 */
export async function actAs(tokenId: number | null) {
  await requireGm();
  await setActingAs(tokenId ? { token: Number(tokenId) } : null);
  revalidatePath("/play"); // this browser's view changes: without it the page waited for its next refresh (every 30 s since P3-1)
  redirect("/play");
}

/** The GM plays as an absent player they added (everything as them, until they switch back). */
export async function playAs(playerId: number | null) {
  await requireGm();
  await setActingAs(playerId ? { player: Number(playerId) } : null);
  revalidatePath("/play"); // as above
  redirect(services.gameSessions.open(currentScope())?.beganAt ? "/play" : "/lobby");
}
