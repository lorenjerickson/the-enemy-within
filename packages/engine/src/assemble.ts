/**
 * The actor, assembled from its sources (G5; G0b M30, M31). One pure function, called whenever the rules need someone
 * in play (a round, an action, a walk): what it can do and how it's doing, and where each part came from. It reads no
 * database and stores nothing; the same sources always give the same actor, so a character that spans sessions or
 * runs is the same actor wherever it's assembled. Dice are rolled when a capability is used (an attack), never here.
 */
import { ATTRIBUTES, type Attribute } from "./attributes.ts";
import type { AssembledActor } from "./actor.ts";
import type { Equipment, Item } from "./catalog.ts";
import { MOVEMENT_TYPES, type MovementType } from "./creatureTypes.ts";
import { extrasOf, resistsOf, restrictionsOf, rollChanges, sensesFrom, noRestrictions, type Effect, type Extra, type Modifier } from "./effects.ts";
import { rulesOf } from "./rules.ts";
import type { AuraModifier } from "./auras.ts";
import type { ModifierTarget } from "./modifiers.ts";
import type { UsableAction } from "./roundPlan.ts";
import { convertSpeed, speedChangeFtPerRound } from "./speed.ts";
import type { Status } from "./status.ts";
import type { ActorSources, SourceModifier, SourceRef, Sourced } from "./sources.ts";

/** Improvise: every actor has it (G0b section 5), whatever its sources. */
export const IMPROVISE: UsableAction = { id: 0, name: "Improvise", seconds: 6, range: 1, attack: null, damage: null, roll: "normal", self: true, description: "Do something the rules don't cover, and settle it with the GM." };
export const EVERYONE: SourceRef = { kind: "everyone", name: "Every actor" };

/** Points of strain on an attribute take at most half of it (C6). */
export const strainPenalty = (score: number, points: number) => Math.max(0, Math.min(points, score - Math.ceil(score / 2)));

const kindRef = (s: ActorSources): SourceRef => ({ kind: "kind", id: s.kind.creature.id, name: s.kind.creature.name });
const rankRef = (r: ActorSources["ranks"][number]): SourceRef => ({ kind: "rank", id: r.id, name: r.name, profession: r.profession });
const itemRef = (w: ActorSources["worn"][number]): SourceRef => ({ kind: "item", id: w.item.id, name: w.item.name, slot: w.slot });
const asBoost = (m: SourceModifier) => ({ target: m.target, value: /^[+-]/.test(m.value.trim()) ? m.value.trim() : `+${m.value.trim()}` });
const flat = (v: string) => (/^[+-]?\d+(\.\d+)?$/.test(v.trim()) ? Number(v.trim()) : null); // dice count when rolled, not on the sheet

/** Every effect counting: its kind's, its ranks', what it wears, and those on the character, each with its source. */
function effectsOf(s: ActorSources): { effect: Effect; from: SourceRef }[] {
  return [
    ...s.kind.standing.map((effect) => ({ effect, from: kindRef(s) })),
    ...s.ranks.flatMap((r) => r.standing.map((effect) => ({ effect, from: rankRef(r) }))),
    ...s.worn.flatMap((w) => w.standing.map((effect) => ({ effect, from: itemRef(w) }))),
    ...s.effects.map((i) => ({ effect: i.effect, from: { kind: "effect", id: i.effect.id, name: i.effect.name } as SourceRef })),
  ];
}

/** The actor from its sources. */
export function assemble(s: ActorSources): AssembledActor {
  const counted = effectsOf(s);
  const mods: { mod: Modifier; name: string }[] = counted.flatMap((c) => c.effect.modifiers.map((mod) => ({ mod, name: c.effect.name })));
  const all = mods.map((m) => m.mod);

  // Every change as a status the rules read, each with where it came from, in the order they apply.
  const tagged: { status: Status; from: SourceRef }[] = [
    ...s.state.statuses.map((status) => ({ status, from: { kind: "everyone", name: status.source } as SourceRef })),
    ...counted.map((c) => ({ status: { source: c.effect.name, ...rollChanges(c.effect.modifiers) } as Status, from: c.from })),
    ...s.ranks.filter((r) => r.modifiers.length).map((r) => ({ status: { source: r.name, boosts: r.modifiers.map(asBoost), grants: [] } as Status, from: rankRef(r) })),
  ];
  if (s.background?.modifiers.length) {
    tagged.push({ status: { source: s.background.name, boosts: s.background.modifiers.map(asBoost), grants: [] }, from: { kind: "background", id: s.background.id, name: s.background.name } });
  }
  const base = s.kind.creature.attributes;
  const strain = ATTRIBUTES.flatMap((a) => { const p = strainPenalty(base[a] ?? 10, s.state.strain[a] ?? 0); return p ? [{ target: `attribute:${a}` as ModifierTarget, value: `-${p}` }] : []; });
  if (strain.length) tagged.push({ status: { source: "Strain", boosts: strain, grants: [] }, from: { kind: "everyone", name: "Strain" } });

  // The rules (attack, defense, damage, saves) over what it wears.
  const items = new Map<number, Item>(s.worn.map((w) => [w.item.id, w.item]));
  const equipment: Equipment = Object.fromEntries(s.worn.map((w) => [w.slot, w.item.id]));
  const h = s.state.health;
  const rules = rulesOf({ attributes: base, equipment }, Math.min(h.current, h.maximum) + h.temporary, tagged.map((t) => t.status), (id) => items.get(id));

  // The sheet: flat changes to attributes and speeds, each with its source.
  const changes = (target: ModifierTarget) => tagged.flatMap((t) => (t.status.boosts ?? []).filter((b) => b.target === target)
    .map((b) => ({ value: flat(b.value), unit: b.unit, from: t.from, part: `${b.value}${b.unit ? ` ${b.unit}` : ""}` })));
  const attributes = Object.fromEntries(ATTRIBUTES.map((a): [Attribute, Sourced<number>] => {
    const c = changes(`attribute:${a}`);
    return [a, { value: (base[a] ?? 10) + c.reduce((n, x) => n + (x.value ?? 0), 0), from: c.map((x) => ({ source: x.from, part: x.part })) }];
  })) as AssembledActor["attributes"];
  const speeds = Object.fromEntries(MOVEMENT_TYPES.map((m): [MovementType, Sourced<number>] => {
    const c = changes(`movement:${m}`), own = s.kind.creature.movement[m];
    const ftPerRound = own ? convertSpeed(own, "ft", "round").value : 0;
    const value = ftPerRound + c.reduce((n, x) => n + (x.value == null ? 0 : speedChangeFtPerRound(x.value, x.unit)), 0);
    return [m, { value: Math.max(0, Math.round(value)), from: c.map((x) => ({ source: x.from, part: x.part })) }];
  })) as AssembledActor["speeds"];

  const extras = { dealing: [] as Extra[], taking: [] as Extra[] };
  let limits = noRestrictions();
  for (const m of mods) {
    const e = extrasOf([m.mod], m.name);
    extras.dealing.push(...e.dealing);
    extras.taking.push(...e.taking);
    limits = restrictionsOf([m.mod], m.name, null, limits);
  }

  return {
    ...rules,
    maxHp: h.maximum,
    allegiance: s.state.allegiance,
    resist: resistsOf(all),
    extras,
    limits,
    auras: all.filter((m): m is AuraModifier => m.kind === "aura"),
    triggers: mods.flatMap((m) => (m.mod.kind === "trigger" ? [{ mod: m.mod, name: m.name }] : [])),
    senses: sensesFrom(all),
    senseMods: all.filter((m) => m.kind === "sense" || m.kind === "cap"),
    characterId: s.characterId,
    name: s.name,
    token: s.token,
    attributes,
    speeds,
    actions: [
      ...s.kind.actions.map((action) => ({ action, from: kindRef(s) })),
      ...s.ranks.flatMap((r) => r.actions.map((action) => ({ action, from: rankRef(r) }))),
      ...s.worn.flatMap((w) => w.actions.map((action) => ({ action, from: itemRef(w) }))),
      { action: IMPROVISE, from: EVERYONE },
    ],
    modifiers: tagged.flatMap((t) => (t.status.boosts ?? []).map((b) => ({ target: b.target, value: b.value, from: t.from }))),
    effects: counted.map((c) => ({ name: c.effect.name, from: c.from })),
  };
}

/** A source as words for the sheet: "Detective (Private eye)", "Revolver (main hand)", "Curse of the Pharaoh". */
export function sourceName(r: SourceRef): string {
  return r.kind === "rank" ? (r.name === r.profession ? r.name : `${r.name} (${r.profession})`) : r.kind === "item" ? `${r.name} (${r.slot})` : r.name;
}
