"use server";

import { has } from "@tew/services/access";

import { timedAction } from "@/lib/timedAction";

import { requireUser } from "@/lib/auth";
import { getOpenGameSession, isRemovedFrom, listPresentPlayers, markPresent } from "@/lib/db/sessions";

/** A player's lobby page checking in, so they show as present. */
export async function checkIn() {
  return timedAction("checkIn", () => checkInNow());
}
async function checkInNow() {
  const user = await requireUser();
  const session = getOpenGameSession();
  if (session && has(user, "player") && !user.playedBy) markPresent(session.id, user.id);
}

/** The open session a player could join, if any and they haven't joined it (for the join prompt). */
export async function waitingSession(): Promise<{ id: number; number: number; began: boolean } | null> {
  const user = await requireUser();
  const session = getOpenGameSession();
  if (!session || !has(user, "player") || user.playedBy || isRemovedFrom(session.id, user.id) || listPresentPlayers(session.id).includes(user.id)) return null;
  return { id: session.id, number: session.number, began: !!session.began_at };
}
