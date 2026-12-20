import type { MySession } from "@wanderlust/contracts";

/**
 * F6P1: the old app's words for joining a session (lobby/JoinPrompt.tsx, the home page, the lobby page), naming the run
 * and the character, since a player can have different characters in different runs at once (Loren, 2026-12-19).
 */
type Waiting = Pick<MySession, "session" | "runName" | "character" | "began">;

/** The join prompt's title: "Session 3 of Undercity is waiting for Wren" (or "is under way for Wren"). */
export const promptTitle = (s: Waiting) => `Session ${s.session} of ${s.runName} ${s.began ? "is under way" : "is waiting"} for ${s.character}`;

/** The join prompt's text, as the old app's. */
export const promptText = (s: Pick<MySession, "began">) => s.began ? "The GM has begun. Join the others?" : "The GM has opened the session. Join the others in the lobby?";

/** The home page's line: "Session 3 of Undercity is about to begin for Wren." */
export const homeLine = (s: Waiting) => `Session ${s.session} of ${s.runName} ${s.began ? "is under way" : "is about to begin"} for ${s.character}.`;

/** The lobby's line under "Session N", as the old app's. */
export const lobbyLine = (keptOut: boolean) => keptOut ? "The GM has left you out of this session." : "Waiting for everyone to join. The GM will begin the session.";

/** How the lobby lists a player: the old app's states (sessions/PlayerPresence.tsx). */
export function presenceState(how: "here" | "played-for" | "kept-out" | null, here: boolean): string {
  if (how === "kept-out") return "left out";
  if (how === "played-for") return here ? "here (GM was playing)" : "GM plays";
  return here ? "here" : "not here yet";
}

/** Where a run's lobby is. */
export const lobbyHref = (s: Pick<MySession, "worldId" | "campaignId" | "runId">) => `/lobby/${s.worldId}/${s.campaignId}/${s.runId}`;

/** F6P2: the GM's line under their lobby list (the old app's, pointing at Play as: Loren, 2026-12-20 (b)). */
export const GM_LOBBY = "Waiting for the players to join. They join from their home page. Mark anyone who can't make it as GM plays, then use Play as in the game to play for them.";

/** F6P2: the GM's attendance buttons for a player, as the old app's: Add (GM plays) only for someone not here; Remove for anyone not left out; Let in for someone left out. */
export function attendanceButtons(how: "here" | "played-for" | "kept-out" | null, here: boolean): ("add" | "remove" | "let-in")[] {
  if (how === "kept-out") return ["let-in"];
  return [...(!here && how !== "played-for" ? ["add" as const] : []), "remove"];
}

/** F6P2: the old app's "Players you play" when there are none. */
export const NONE_PLAYED = "None. Add absent players in the session's lobby list.";

/** F6P3: when a session started, as the old Sessions page wrote it ("Sun, Dec 20, 2026, 3:10 AM"). */
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

/** F6P3: the day a session started, as the old session page wrote it ("December 20, 2026"). */
export const formatDay = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
