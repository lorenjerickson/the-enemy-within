import type { ArtifactId } from "@wanderlust/domain";
import { healthIn } from "@wanderlust/engine/health";
import type { RunEvent, RunToken } from "@wanderlust/engine/run";
import { newId, type RunScope } from "@wanderlust/services";
import type { Repos } from "./deps.ts";
import { partyOf } from "./f3c.players.ts";
import { systemOf, type Said, type PlayedSystem } from "./system.ts";

/**
 * F6c3 (the old app's landSprung, catchInArea and hazardRolled): a hazard a walk sets off lands on the walker through
 * the system's area.damage rule. A player's character is asked for the save (a roll request, its source the hazard,
 * the moment and the walk, so two hazards are two rolls) and the damage lands when their roll comes in; the GM's
 * creatures are rolled now. Damage changes a character's health in the run (Loren: at once, without waiting for the
 * GM to settle a held walk). Effects are F6d's.
 */
type HazardF = { name?: string; damage?: string; save?: { ability: string; dc: number; half?: boolean } | null; start?: "active" | "dormant"; stops?: boolean };
type Fired = { id: string; when: string };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** The old roundStory severity: how bad a wound is, from the share of their health it took. */
export const severity = (hurt: number) => (hurt <= 0.15 ? "minor" : hurt <= 0.35 ? "moderate" : hurt <= 0.6 ? "serious" : "grievous");
/** The old words: a dormant hazard is a trap they activated; an active one they walk into. */
const opening = (f: HazardF) => (f.start === "dormant" ? `You activated a trap (${f.name})!` : `You walk into ${f.name}!`);
/** What the player is asked (hazards.ts:43, areas.ts:36). */
export const askWords = (f: HazardF, attribute: string) => `${opening(f)} Roll your ${cap(attribute)} save.${f.stops ? " You stop where you are." : ""}`;
/** What the player is told when it lands (hazards.ts:57-58, 72). */
export const landWords = (f: HazardF, l: { saved: boolean; amount: number; down: boolean; max: number | null }) => {
  const you = l.amount > 0 ? `${l.saved ? "you partly get clear but are" : "you're"} hurt: ${severity(l.amount / Math.max(1, l.max ?? l.amount))} (-${l.amount})${l.down ? ", and you go down" : ""}`
    : l.saved ? "you get clear" : "it does you no harm";
  return `${opening(f)} ${cap(you)}${f.stops ? ", you stop where you are" : ""}.`;
};

/** A character's attribute scores in the run (its own over its creature's), or a creature's. */
async function scoresOf(repos: Repos, s: RunScope, of: RunToken["of"]): Promise<Record<string, number>> {
  const get = async (kind: "character" | "creature", id: string) => (await repos.authoring.get(s, kind, id as ArtifactId))
    ?? (await repos.authoring.get(await repos.scopes.prove(s.userId, { worldId: s.worldId, campaignId: s.campaignId }, s.as), kind, id as ArtifactId).catch(() => undefined));
  if (of.kind === "creature") return ((await get("creature", of.id))?.fields as { attributes?: Record<string, number> } | undefined)?.attributes ?? {};
  const c = await get("character", of.id);
  const own = (c?.fields as { attributes?: Record<string, number> | null } | undefined)?.attributes;
  const cr = c?.links.find((l) => l.kind === "creature")?.to;
  const creature = cr ? await get("creature", cr) : undefined;
  return { ...((creature?.fields as { attributes?: Record<string, number> } | undefined)?.attributes ?? {}), ...(own ?? {}) };
}

/** The events a walk's hazards add: a save asked of a player, or (rolled now) the damage, the health left and the GM's line. */
export async function hazardsLand(repos: Repos, s: RunScope, token: RunToken, fired: Fired[]): Promise<RunEvent[]> {
  if (!fired.length) return [];
  const gm = { ...s, as: "gm", userId: (await repos.scopes.world(s)).gmUserId } as RunScope;
  const events = (await repos.runs.read(gm)).map((r) => r.event as RunEvent);
  const member = token.of.kind === "character" ? (await partyOf(repos, gm)).members.find((m) => m.character.id === token.of.id) : undefined;
  const scores = await scoresOf(repos, gm, token.of);
  const health = token.of.kind === "character" ? healthIn(events).get(token.of.id) ?? null : null;
  const walk = newId(), out: RunEvent[] = [], system = await systemOf(repos, gm);
  let now = health ? { max: health.max, current: health.current, temporary: health.temporary } : null;
  for (const f0 of fired) {
    const h = await repos.authoring.get(gm, "hazard", f0.id as ArtifactId);
    const f = h?.fields as HazardF | undefined;
    if (!f?.damage) continue;
    const source = `hazard:${f0.id}:${f0.when}:${walk}`;
    const r = system.caught({ name: token.name, scores, played: !!member, health: now, hazard: { name: f.name ?? "A hazard", damage: f.damage, save: f.save ?? null }, source });
    if (r.waits) {
      out.push({ type: "RollAsked", request: newId(), source, character: token.of.id, name: token.name, player: member!.userId, roll: `save:${r.attribute}`, purpose: askWords(f, r.attribute), dc: r.dc, blind: false, mode: r.mode, by: s.userId });
      continue;
    }
    out.push(...landed(token, f, f0.id, r, isDown(system, r.after, now), now, s.userId));
    if (r.after && now) now = { ...now, ...r.after };
  }
  return out;
}

/** Whether what's left means they're down, as the system says. */
const isDown = (system: PlayedSystem, after: { current: number; temporary: number } | null, now: { max: number } | null) => !!after && system.isDown({ max: now?.max ?? 0, ...after });

/** The damage and the GM's line (hazards.ts:70), and the character's health after it. */
function landed(token: RunToken, f: HazardF, hazard: string, r: { saved: boolean; total: number | null; amount: number; after: { current: number; temporary: number } | null; said: Said[] }, down: boolean, now: { max: number; current: number; temporary: number } | null, by: string): RunEvent[] {
  const out: RunEvent[] = [{ type: "HazardLanded", token: token.id, name: token.name, hazard, what: f.name ?? "A hazard", dormant: f.start === "dormant",
    save: f.save && r.total !== null ? { attribute: f.save.ability.trim().toLowerCase(), total: r.total, dc: f.save.dc, saved: r.saved } : null, amount: r.amount, down, by }];
  if (r.after && now && token.of.kind === "character") out.push({ type: "CharacterHealthSet", id: token.of.id, name: token.name, how: "damage", amount: r.amount, ...r.after }, ...r.said.map((x) => ({ type: "RuleSaid" as const, id: token.of.id, ...x })));
  return out;
}

/** F6c3: the player's save for a hazard came in: it lands (the old hazardRolled), and what they're told. */
export async function hazardRolled(repos: Repos, s: RunScope, asked: { source: string; character: string; name: string }, total: number, token: RunToken | null): Promise<{ events: RunEvent[]; outcome: string } | null> {
  const m = asked.source.match(/^hazard:([^:]+):/);
  if (!m) return null;
  const gm = { ...s, as: "gm", userId: (await repos.scopes.world(s)).gmUserId } as RunScope;
  const f = (await repos.authoring.get(gm, "hazard", m[1] as ArtifactId))?.fields as HazardF | undefined;
  if (!f?.damage) return { events: [], outcome: "It's gone." };
  const events = (await repos.runs.read(gm)).map((r) => r.event as RunEvent);
  const h = healthIn(events).get(asked.character) ?? null;
  const now = h ? { max: h.max, current: h.current, temporary: h.temporary } : null;
  const of = { kind: "character" as const, id: asked.character };
  const system = await systemOf(repos, gm);
  const r = system.caught({ name: asked.name, scores: await scoresOf(repos, gm, of), played: true, health: now, hazard: { name: f.name ?? "A hazard", damage: f.damage, save: f.save ?? null }, source: asked.source, rolled: total });
  if (r.waits) return null;
  const t = token ?? { id: "", level: "", at: { x: 0, y: 0 }, name: asked.name, of, from: "party" as const };
  const down = isDown(system, r.after, now);
  return { events: landed(t, f, m[1]!, r, down, now, s.userId), outcome: landWords(f, { saved: r.saved, amount: r.amount, down, max: now?.max ?? null }) };
}
