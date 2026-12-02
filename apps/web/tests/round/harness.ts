// Small builders for round-resolution tests: fighters with fixed rolls, movers, plan steps, and one call to resolve.
import { resolveMovement, type Combatant, type Mover, type RoundTrap } from "@/lib/resolveRound";
import type { MapTrigger } from "@/lib/triggers";
import type { LevelLink } from "@/lib/levelLinks";
import type { GearAction, PlanStep } from "@/lib/roundPlan";
import type { PlayerActionId } from "@/lib/playerActions";
import type { Allegiance } from "@/lib/sides";
import type { Segment } from "@/lib/visibility";
import type { LastingArea } from "@/lib/aoe";
import type { EffectInstance, Effect, Modifier } from "@tew/engine/effects";
import { NEW_EFFECT_LIFECYCLE, forRounds } from "@tew/engine/effects";

export type Pos = { col: number; row: number };
export type Fake = Combatant & { attacks: { against: string[]; more: string[] }[] };

/** A fighter whose rolls always come up the same: to-hit `hit` (natural `nat`), defense `def`, damage `dmg`, saves `save`. */
export function fighter(o: { hp?: number; hit?: number; nat?: number; def?: number; dmg?: number; save?: number; side?: Allegiance } = {}, extra: Partial<Combatant> = {}): Fake {
  const attacks: Fake["attacks"] = [];
  return {
    hp: o.hp ?? 20,
    maxHp: o.hp ?? 20,
    statuses: [],
    allegiance: o.side ?? "hostile",
    attack: (_use, against, more = []) => {
      attacks.push({ against: (against?.statuses ?? []).map((s) => s.source), more: [...more] });
      const natural = o.nat ?? 10;
      return { total: o.hit ?? 15, text: "fixed", natural, crit: natural === 20, fumble: natural === 1 };
    },
    defense: () => ({ total: o.def ?? 12, text: "fixed" }),
    damage: (_use, crit) => ({ total: (o.dmg ?? 5) * (crit ? 2 : 1), text: "fixed" }),
    save: (_attr: unknown, more: string[] = []) => ({ total: (o.save ?? 10) + (more.includes("advantage") ? 100 : 0), text: more.includes("advantage") ? "advantage" : "fixed" }), // advantage shows as +100
    ...extra,
    attacks,
  };
}

export const mover = (tokenId: number, start: Pos, plan: PlanStep[] = [], o: Partial<Mover> = {}): Mover => ({ tokenId, name: `T${tokenId}`, initiative: 20 - tokenId, start, plan, fps: 5, ...o });
export const move = (col: number, row: number, feet = 5): PlanStep => ({ kind: "move", to: { col, row }, feet });
export const act = (action: PlayerActionId, extra: Partial<Extract<PlanStep, { kind: "action" }>> = {}): PlanStep => ({ kind: "action", action, ...extra });
export const attack = (id: number, extra: Partial<Extract<PlanStep, { kind: "action" }>> = {}) => act("attack", { target: { id, name: `T${id}` }, ...extra });
export const gear = (g: Partial<GearAction> = {}): GearAction => ({ id: 100, name: "Strike", seconds: 2, range: 1, attack: "+0", damage: "1d6", roll: "normal", ...g });
export const wall = (x1: number, y1: number, x2: number, y2: number): Segment => ({ a: { x: x1, y: y1 }, b: { x: x2, y: y2 } });

export const anEffect = (id: number, name: string, modifiers: Modifier[], extra: Partial<Effect> = {}): Effect => ({
  id, name, description: "", ...NEW_EFFECT_LIFECYCLE, ...forRounds(3), modifiers, ...extra,
});

export function resolve(
  movers: Mover[],
  fighters: Record<number, Combatant>,
  o: { bystanders?: { tokenId: number; name: string; at: Pos }[]; walls?: Segment[]; lasting?: LastingArea[]; decisions?: Record<string, number>; effectInstances?: Record<number, EffectInstance[]>; rollers?: number[]; gridless?: boolean; lit?: (p: Pos) => boolean; traps?: RoundTrap[]; triggers?: MapTrigger[]; links?: LevelLink[]; assists?: Map<number, { by: number; name: string }>; hidden?: Map<number, number> ; exposure?: import("@/lib/exposure").Exposures; fogAt?: (p: { x: number; y: number }) => boolean; smokeTraps?: Map<number, import("@/lib/aoe").AreaAt> } = {},
) {
  const r = resolveMovement(
    movers, o.bystanders ?? [], o.walls ?? [], o.gridless ?? false,
    new Map(Object.entries(fighters).map(([k, v]) => [Number(k), v])),
    o.walls ?? [], o.lasting ?? [], o.decisions ?? {},
    new Map(Object.entries(o.effectInstances ?? {}).map(([k, v]) => [Number(k), v])),
    new Set(o.rollers ?? []), new Set(), o.lit, o.traps, o.triggers, o.links, o.assists, o.hidden, o.exposure, o.fogAt, o.smokeTraps,
  );
  return { ...r, text: r.log.join("\n"), at: (sec: number) => r.frames[sec - 1].lines.join("\n") };
}
