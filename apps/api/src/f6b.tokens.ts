import { type RunEvent, type RunToken } from "@wanderlust/engine/run";
import type { Point } from "@wanderlust/engine/visibility";
import type { RunScope } from "@wanderlust/services";
import type { Repos } from "./deps.ts";

/** The run's tokens (F6b1, F6b2), apart from the sight routes so the players' routes can use them without a cycle. */

/** A token as a viewer gets it: where it is now, and the route of its last walk (F6b2), for screens to play. */
/** startedAt (F6P6): when the walk was recorded (ms), to time two walks against each other. */
export type SeenToken = RunToken & { walk: { path: Point[]; feetPerSecond: number; position: number; startedAt?: number } | null };

/** The run's tokens where they are now: the latest TokensPlaced, then each TokenMoved (F6b2) and level link taken (F6b4a) since. */
export async function tokensOf(repos: Repos, scope: RunScope): Promise<SeenToken[]> {
  // These events are the GM's (they show hidden creatures), so they're read as the run's GM; callers filter what's shown.
  const events = await repos.runs.read({ ...scope, as: "gm" } as RunScope);
  let tokens: SeenToken[] = [];
  for (const r of events) {
    const e = r.event;
    if (e.type === "TokensPlaced") {
      const before = new Map(tokens.map((t) => [t.id, t]));
      tokens = e.tokens.map((t) => (e.why === "joined" || e.why === "left" || e.why === "placed") && before.has(t.id) ? before.get(t.id)! : { ...t, walk: null });
    } else if (e.type === "TokenMoved" && e.put) {
      tokens = tokens.map((t) => t.id === e.token ? { ...t, level: e.level, at: e.path[e.path.length - 1]!, walk: null } : t);
    } else if (e.type === "TokenMoved") {
      tokens = tokens.map((t) => t.id === e.token ? { ...t, level: e.level, at: e.path[e.path.length - 1]!, walk: { path: e.path, feetPerSecond: e.feetPerSecond, position: r.position, startedAt: new Date(r.recordedAt).getTime() } } : t);
    } else if (e.type === "LevelLinkTaken") {
      // F6b4a: taking a level link puts the token on the other level, with no walk to play there.
      tokens = tokens.map((t) => t.id === e.token ? { ...t, level: e.to, at: e.at, walk: null } : t);
    }
  }
  return tokens;
}

/**
 * F6b1: a joining player's character gets a token at the campaign's party start (the next free spot, 5 ft apart), and
 * a leaving one loses it; recorded as TokensPlaced (why "joined" or "left") with every token, so the latest is current.
 */
export async function partyTokenChange(repos: Repos, run: RunScope, character: { id: string; name: string }, how: "joined" | "left"): Promise<RunEvent | null> {
  const now = await tokensOf(repos, run);
  const has = now.some((t) => t.of.kind === "character" && t.of.id === character.id);
  if (how === "left") return has ? { type: "TokensPlaced", why: "left", tokens: now.filter((t) => !(t.of.kind === "character" && t.of.id === character.id)) } : null;
  // F6P9 (the old app): a joining character isn't set out; the GM places them in the start area (toPlace).
  return null;
}


/** F6P9 (the old app): in a session, the party's start and the players' characters with no token yet, for the GM. */
export async function toPlace(repos: Repos, run: RunScope, members: { userId: string; player: string; character: { id: string; name: string } }[]) {
  const start = (await repos.authoring.list(run, "party_start"))[0];
  const level = start?.links.find((l) => l.kind === "level")?.to as string | undefined;
  if (!start || !level) return null;
  const now = await tokensOf(repos, run);
  const who = members.filter((m) => !now.some((t) => t.of.kind === "character" && t.of.id === m.character.id))
    .map((m) => ({ character: m.character.id, name: m.character.name, player: m.player }))
    .sort((x, y) => x.player.localeCompare(y.player) || x.name.localeCompare(y.name));
  if (!who.length) return null;
  const f = start.fields as { a: Point; b: Point };
  return { level, a: f.a, b: f.b, who, tokens: now };
}

/** F6P9 (the old app): where a token placed at `at` stands, kept wholly inside the start area (null: outside it). */
export function inStart(at: Point, a: Point, b: Point): Point | null {
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  if (at.x < x0 || at.x > x1 || at.y < y0 || at.y > y1) return null;
  const keep = (v: number, lo: number, hi: number) => (hi - lo < 5 ? (lo + hi) / 2 : Math.min(Math.max(v, lo + 2.5), hi - 2.5));
  return { x: keep(at.x, x0, x1), y: keep(at.y, y0, y1) };
}
