import { Controller, Get, Inject, Req } from "@nestjs/common";
import type { RunEvent, RunToken } from "@wanderlust/engine/run";
import { insidePolygon, visibilityPolygon, type Point, type Segment } from "@wanderlust/engine/visibility";
import { litAt, type Light } from "@wanderlust/engine/light";
import type { RunScope } from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { REPOS, type Repos } from "./deps.ts";
import { partyOf } from "./f3c.players.ts";

/** How far anyone can see in the open, in feet (walls, closed doors and darkness cut it shorter). */
const SIGHT_FEET = 1000;

/** F6b1: what a viewer sees of the run's map: the tokens, and for a player their character's sight. */
export type Sight = {
  tokens: RunToken[];
  /** A player's: where their character is and what it sees (a polygon, in feet); null for the GM and spectators. */
  sight: { level: string; at: Point; polygon: Point[] } | null;
  /** The level shown (the player's character's, else the first token's): its name, colour and walls and doors, in feet. */
  level: { id: string; name: string; background: string; walls: { a: Point; b: Point; door: boolean; open: boolean }[] } | null;
};

/** The run's tokens where they are now (the latest TokensPlaced; movement comes with F6b2). */
export async function tokensOf(repos: Repos, scope: RunScope): Promise<RunToken[]> {
  // TokensPlaced is the GM's (it shows hidden creatures), so it's read as the run's GM; callers filter what's shown.
  const placed = (await repos.runs.read({ ...scope, as: "gm" } as RunScope)).map((r) => r.event).filter((e) => e.type === "TokensPlaced");
  return placed.length ? (placed[placed.length - 1] as { tokens: RunToken[] }).tokens : [];
}

/**
 * F6b1 (E6): the GM sees every token; a spectator the party's; a player what their character can see from where it
 * stands: in line of sight (walls and closed doors block it) and lit (the level's light, or a light that's on and
 * reaches it). Worked out here, so a player's screen is never sent what their character can't see.
 */
@Controller("worlds/:w/campaigns/:c/runs/:r/sight")
export class SightController {
  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  @Get()
  @Needs({ as: "viewer" })
  async get(@Req() req: unknown): Promise<Sight> {
    const scope = signed(req).scope as RunScope;
    const seen = await this.seen(scope);
    const id = seen.sight?.level ?? seen.tokens[0]?.level;
    if (!id) return { ...seen, level: null };
    const [level, structures] = await Promise.all([this.repos.authoring.get(scope, "level", id as never), this.repos.authoring.list(scope, "structure")]);
    // A player is sent only the walls and doors their character can see (a little past the edge of its sight).
    const poly = seen.sight?.polygon;
    const near = (p: Point) => !poly || insidePolygon(p, poly) || poly.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1);
    const walls = structures.filter((s) => s.links.some((l) => l.kind === "level" && l.to === id)).flatMap((s) => {
      const f = s.fields as { kind: string; a: Point; b: Point; open?: boolean };
      const mid = { x: (f.a.x + f.b.x) / 2, y: (f.a.y + f.b.y) / 2 };
      return (f.kind === "wall" || f.kind === "door") && (near(f.a) || near(f.b) || near(mid)) ? [{ a: f.a, b: f.b, door: f.kind === "door", open: !!f.open }] : [];
    });
    const lf = (level?.fields ?? {}) as { name?: string; background?: string };
    return { ...seen, level: { id, name: String(lf.name ?? ""), background: String(lf.background ?? "#1b2129"), walls } };
  }

  private async seen(scope: RunScope): Promise<Omit<Sight, "level">> {
    const tokens = await tokensOf(this.repos, scope);
    if (scope.as === "gm") return { tokens, sight: null };
    if (scope.as !== "player") return { tokens: tokens.filter((t) => t.from === "party"), sight: null };
    const mine = (await partyOf(this.repos, scope)).members.find((m) => m.userId === scope.userId);
    const me = mine ? tokens.find((t) => t.of.kind === "character" && t.of.id === mine.character.id) : undefined;
    if (!me) return { tokens: [], sight: null };
    const on = <T extends { links: { kind: string; to: unknown }[] }>(x: T) => x.links.some((l) => l.kind === "level" && l.to === me.level);
    const [structures, lights, level] = await Promise.all([
      this.repos.authoring.list(scope, "structure"), this.repos.authoring.list(scope, "light"), this.repos.authoring.get(scope, "level", me.level as never),
    ]);
    const walls: Segment[] = structures.filter(on).flatMap((s) => {
      const f = s.fields as { kind: string; a: Point; b: Point; open?: boolean };
      return f.kind === "wall" || (f.kind === "door" && !f.open) ? [{ a: f.a, b: f.b }] : [];
    });
    const lit: Light[] = lights.filter(on).map((l) => {
      const f = l.fields as { kind: string; at: Point; radius: number; angle?: number; spread?: number; on?: boolean };
      return { kind: f.kind, x: f.at.x, y: f.at.y, radius: f.radius, angle: f.angle ?? 0, spread: f.spread ?? 360, on: f.on ?? true };
    });
    const illumination = Number((level?.fields as { illumination?: number } | undefined)?.illumination ?? 1);
    const polygon = visibilityPolygon(me.at, SIGHT_FEET, walls);
    const seen = (t: RunToken) => t.id === me.id || (t.level === me.level && insidePolygon(t.at, polygon) && litAt(t.at, illumination, lit, walls));
    return { tokens: tokens.filter(seen), sight: { level: me.level, at: me.at, polygon } };
  }
}

/**
 * F6b1: a joining player's character gets a token at the campaign's party start (the next free spot, 5 ft apart), and
 * a leaving one loses it; recorded as TokensPlaced (why "joined" or "left") with every token, so the latest is current.
 */
export async function partyTokenChange(repos: Repos, run: RunScope, character: { id: string; name: string }, how: "joined" | "left"): Promise<RunEvent | null> {
  const now = await tokensOf(repos, run);
  const has = now.some((t) => t.of.kind === "character" && t.of.id === character.id);
  if (how === "left") return has ? { type: "TokensPlaced", why: "left", tokens: now.filter((t) => !(t.of.kind === "character" && t.of.id === character.id)) } : null;
  if (has) return null;
  const start = (await repos.authoring.list(run, "party_start"))[0];
  const level = start?.links.find((l) => l.kind === "level")?.to as string | undefined;
  if (!start || !level) return null;
  const f = start.fields as { a: Point; b: Point };
  const x0 = Math.min(f.a.x, f.b.x), y0 = Math.min(f.a.y, f.b.y), across = Math.max(1, Math.floor(Math.abs(f.a.x - f.b.x) / 5));
  const taken = new Set(now.filter((t) => t.level === level).map((t) => `${t.at.x},${t.at.y}`));
  let i = 0;
  const spot = () => ({ x: x0 + 2.5 + (i % across) * 5, y: y0 + 2.5 + Math.floor(i / across) * 5 });
  while (taken.has(`${spot().x},${spot().y}`)) i++;
  const token: RunToken = { id: `party:${character.id}`, level, at: spot(), name: character.name, of: { kind: "character", id: character.id }, from: "party" };
  return { type: "TokensPlaced", why: "joined", tokens: [...now, token] };
}
