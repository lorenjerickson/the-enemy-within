import "@/lib/db/runCharacters"; // run_character_sheets
import { cache } from "react";
import { asSpeed, feetPerSecond, speedChangeFtPerRound } from "@/lib/speed";
/**
 * Everything that changes a creature's numbers right now, in one place, so every roll and every speed sees the same
 * thing: statuses left by actions, effects on it (their modifiers), and a character's profession
 * modifiers (always on).
 */
import { getStrain, getStandingUses, type EffectUse } from "@/lib/db/effects";
import { db } from "@/lib/db/connection";
import { type Equipment } from "@/lib/catalog";
import { listCharacterRankIds } from "@/lib/db/professions";
import { getRank, listRankModifiers } from "@/lib/db/professions";
import { getItem } from "@/lib/db/items";
import { getStandingEffects, listEffectInstances } from "@/lib/db/effects";
import { listEffectDefs } from "@/lib/db/effectCatalog";
import { listTokenStatuses } from "@/lib/db/tokens";
import { blindRangeOf, sensesFrom, type Senses } from "@tew/engine/effects";
import { FOG_SIGHT_FT, inFog, listLastingAreas, moveBlockers } from "@/lib/levelHazards";
import { getTokenMover } from "@/lib/db/tokens";
import type { Segment } from "@/lib/visibility";
import { currentScope, services } from "@/lib/services";
import { impassableEdges, traitAt, type Hazard, type Trait } from "@/lib/hazards";
import { combineResist, extrasOf, modifiersOf, resistsOf, restrictionsOf, rollChanges, noRestrictions, type EffectDef, type Extra, type Resist, type Restrictions } from "@tew/engine/effects";
import { combineModes, d20Tweaks, settled, type Status } from "@/lib/status";
import { diceRange } from "@/lib/dice";
import { ATTRIBUTES, SKILLS_BY_ATTRIBUTE, formatModifier, modifier, type Attribute, type Attributes } from "@/lib/attributes";
import type { RollPart, RollSpec } from "@/lib/rolls";
import type { ModifierTarget } from "@/lib/modifiers";
import type { MovementType } from "@/lib/creatureTypes";
import { inPlay, pinOf } from "@/lib/db/versions";

/** A character's profession modifiers, as statuses (one per profession) that never run out. */
export function professionStatuses(characterId: number | null): Status[] {
  if (!characterId) return [];
  return listCharacterRankIds(characterId).flatMap((pid) => {
    const boosts = listRankModifiers(pid).filter((m) => m.value.trim() && m.value.trim() !== "0").map((m) => ({ target: m.target as ModifierTarget, value: /^[+-]/.test(m.value.trim()) ? m.value.trim() : `+${m.value.trim()}` }));
    return boosts.length ? [{ source: getRank(pid)?.name ?? "Profession", boosts, grants: [] }] : [];
  });
}

// Read once per render (P4-2): who a token is and what it wears, a creature's name and gear, a character's gear.
const tokenGearRow = cache((tokenId: number) => db.prepare<[number], { creature_id: number | null; character_id: number | null; equipment: string | null }>("SELECT creature_id, character_id, equipment FROM run_tokens WHERE id = ?").get(tokenId));
const creatureGearRow = cache((id: number) => db.prepare<[number], { name: string; equipment: string }>(`SELECT name, equipment FROM ${inPlay("creatures")} AS c WHERE id = ?`).get(id));
const characterGearRow = cache((id: number) => db.prepare<[number], { equipment: string }>("SELECT equipment FROM run_character_sheets WHERE id = ?").get(id));

/**
 * A token's standing effects: a creature's own (always on) and those of what it has equipped, each with where it
 * comes from ("Giant Rat", "Rubber gloves").
 */
export function standingEffects(tokenId: number, equipment?: Equipment): (EffectDef & { from: string })[] {
  const t = tokenGearRow(tokenId);
  if (!t) return [];
  const all = listEffectDefs(pinOf(currentScope())), byId = (uses: EffectUse[], from: string) => uses.flatMap((u) => { const e = u.copy ?? all.find((x) => x.id === u.id); return e ? [{ ...e, from }] : []; }); // each use's own copy (backlog W), else the catalog's
  const creature = t.creature_id ? creatureGearRow(t.creature_id) : undefined;
  const worn: Equipment = equipment ?? JSON.parse(
    (t.character_id ? characterGearRow(t.character_id)?.equipment : t.equipment ?? creature?.equipment) ?? "{}",
  );
  return [
    ...(t.creature_id && creature ? byId(getStandingUses({ creature_id: t.creature_id }), creature.name) : []),
    ...[...new Set(Object.values(worn).filter((id): id is number => !!id))].flatMap((id) => { const item = getItem(id); return item ? byId(getStandingUses({ item_id: id }), item.name) : []; }),
  ];
}

/** Standing effects as statuses (their boosts and roll effects). */
export const standingStatuses = (tokenId: number, equipment?: Equipment): Status[] =>
  standingEffects(tokenId, equipment).map((e) => ({ source: `${e.name} (${e.from})`, ...rollChanges(e.modifiers) })).filter((s) => s.boosts.length || s.grants.length || s.sets.length || s.factors.length || s.tweaks.length || s.caps.length);

/** How a token takes each kind of damage now: its standing effects and the effects on it. */
export function resistancesOf(tokenId: number, levelId: number, equipment?: Equipment): Record<string, Resist[]> {
  const out = resistsOf(standingEffects(tokenId, equipment).flatMap((e) => e.modifiers));
  for (const a of listEffectInstances(levelId).get(tokenId) ?? []) resistsOf(modifiersOf(a.effect), out);
  return out;
}
export const resistanceTo = (r: Record<string, Resist[]>, type: string) => combineResist(r[type]);

/** What a token can see, and whether it can be seen, now: its standing effects and the effects on it. */
export function sensesOf(tokenId: number, levelId?: number): Senses {
  const level = levelId ?? db.prepare<[number], { level_id: number }>("SELECT level_id FROM run_tokens WHERE id = ?").get(tokenId)?.level_id;
  const s = sensesFrom([...standingEffects(tokenId).flatMap((e) => e.modifiers), ...(level !== undefined ? (listEffectInstances(level).get(tokenId) ?? []).flatMap((a) => modifiersOf(a.effect)) : [])]);
  // In fog: they see no further than 15 ft (as a blind creature perceives, at that range).
  const t = level !== undefined ? db.prepare<[number], { col: number; row: number }>("SELECT col, row FROM run_tokens WHERE id = ?").get(tokenId) : undefined;
  if (t && level !== undefined && inFog(level, { x: t.col + 0.5, y: t.row + 0.5 })) return { ...s, blind: true, blindRange: Math.min(s.blind ? s.blindRange : Infinity, blindRangeOf(FOG_SIGHT_FT)) };
  return s;
}

/** What a token can't do now (effects on it, its standing effects), and why. */
export function restrictionsOn(tokenId: number, levelId?: number): Restrictions {
  const level = levelId ?? db.prepare<[number], { level_id: number }>("SELECT level_id FROM run_tokens WHERE id = ?").get(tokenId)?.level_id;
  const out = noRestrictions();
  for (const e of standingEffects(tokenId)) restrictionsOf(e.modifiers, e.name, null, out);
  if (level !== undefined) for (const a of listEffectInstances(level).get(tokenId) ?? []) restrictionsOf(modifiersOf(a.effect), a.effect.name, a.by, out);
  return out;
}

/**
 * A token's maximum health now: the rolled maximum, plus professions' health modifiers (always on) and effects'
 * or standing effects' changes to it (Aid +5; a necrotic drain); never below 1.
 */
export function effectiveMaxHp(tokenId: number, stored: number): number {
  const t = db.prepare<[number], { level_id: number; character_id: number | null }>("SELECT level_id, character_id FROM run_tokens WHERE id = ?").get(tokenId);
  if (!t) return stored;
  const fromProfessions = steadyBoost(professionStatuses(t.character_id), "health");
  const mods = [...standingEffects(tokenId).flatMap((e) => e.modifiers), ...(listEffectInstances(t.level_id).get(tokenId) ?? []).flatMap((a) => modifiersOf(a.effect))];
  return Math.max(1, stored + fromProfessions + mods.reduce((sum, m) => sum + (m.kind === "maxhp" ? m.value : 0), 0));
}

/** Whether a token has an effect it can spend its action shaking off (Shake off). */
export function canShakeOff(tokenId: number, levelId: number): boolean {
  return (listEffectInstances(levelId).get(tokenId) ?? []).some((a) => a.effect.saveAction && a.effect.saveAttr);
}

/** Extra damage on hits a token carries now: from its standing effects (taking: from anyone) and the effects on it (taking: from whoever put each on it). */
export function extrasOn(tokenId: number, levelId: number): { dealing: Extra[]; taking: Extra[] } {
  const out = { dealing: [] as Extra[], taking: [] as Extra[] };
  const add = (x: { dealing: Extra[]; taking: Extra[] }) => { out.dealing.push(...x.dealing); out.taking.push(...x.taking); };
  for (const e of standingEffects(tokenId)) add(extrasOf(e.modifiers, e.name));
  for (const a of listEffectInstances(levelId).get(tokenId) ?? []) add(extrasOf(modifiersOf(a.effect), a.effect.name, a.by));
  return out;
}

/** Every status-like change on a token now: statuses, effects, standing effects, professions. */
/** A token's base attribute scores (its character's or creature's). */
function baseAttributes(tokenId: number): Partial<Attributes> {
  const t = db.prepare<[number], { character_id: number | null; creature_id: number | null }>("SELECT character_id, creature_id FROM run_tokens WHERE id = ?").get(tokenId);
  const row = t?.character_id
    ? db.prepare<[number], { attributes: string }>("SELECT attributes FROM run_character_sheets WHERE id = ?").get(t.character_id)
    : t?.creature_id ? db.prepare<[number], { attributes: string }>(`SELECT attributes FROM ${inPlay("creatures")} AS c WHERE id = ?`).get(t.creature_id) : undefined;
  return JSON.parse(row?.attributes ?? "{}");
}

/** Strain on an attribute as a penalty: −1 a point, but never taking the score below half (rounded up). */
export const strainPenalty = (score: number, points: number) => Math.min(points, score - Math.ceil(score / 2));

/** A token's strain as a status (attribute penalties), or none. */
export function strainStatus(tokenId: number): Status | undefined {
  const strain = getStrain(tokenId), attrs = baseAttributes(tokenId);
  const boosts = (Object.entries(strain) as [Attribute, number][]).flatMap(([a, n]) => { const p = strainPenalty(attrs[a] ?? 10, n); return p > 0 ? [{ target: `attribute:${a}` as ModifierTarget, value: `-${p}` }] : []; });
  return boosts.length ? { source: "Strain", boosts, grants: [] } : undefined;
}

export function changesOn(tokenId: number): Status[] {
  const t = db.prepare<[number], { level_id: number; character_id: number | null }>("SELECT level_id, character_id FROM run_tokens WHERE id = ?").get(tokenId);
  if (!t) return [];
  return [
    ...(listTokenStatuses(t.level_id).get(tokenId) ?? []),
    ...(listEffectInstances(t.level_id).get(tokenId) ?? []).map((a) => ({ source: a.effect.name, ...rollChanges(modifiersOf(a.effect)) })),
    ...standingStatuses(tokenId),
    ...professionStatuses(t.character_id),
    ...(strainStatus(tokenId) ? [strainStatus(tokenId)!] : []),
  ];
}

/** A boost's value as a steady number (dice count as their average: speed and scores can't be rolled each time). */
const steady = (value: string) => {
  const r = diceRange(value.replace(/^\+/, ""));
  return Math.round((r.min + r.max) / 2);
};

/** The boosts on one thing, added up as steady numbers. */
export const steadyBoost = (changes: Status[], target: ModifierTarget) => changes.flatMap((s) => s.boosts.filter((b) => b.target === target)).reduce((sum, b) => sum + steady(b.value), 0);

/** Speed multipliers on a token now (effects, standing effects): Prone ×½, a haste ×2. */
export function speedFactor(tokenId: number): number {
  const t = db.prepare<[number], { level_id: number }>("SELECT level_id FROM run_tokens WHERE id = ?").get(tokenId);
  const mods = [...standingEffects(tokenId).flatMap((e) => e.modifiers), ...(t ? (listEffectInstances(t.level_id).get(tokenId) ?? []).flatMap((a) => modifiersOf(a.effect)) : [])];
  return mods.reduce((f, m) => (m.kind === "speed" ? f * m.factor : f), 1);
}

/** Whether a token stands in an active hazard with this trait (on ice, in deep water). */
function standsIn(tokenId: number, trait: Trait): boolean {
  const t = db.prepare<[number], { level_id: number; col: number; row: number }>("SELECT level_id, col, row FROM run_tokens WHERE id = ?").get(tokenId);
  return !!t && traitAt(listLastingAreas(t.level_id) as Hazard[], trait, { x: t.col + 0.5, y: t.row + 0.5 }, services.calendar.now(currentScope()));
}

/** What stops this token moving: walls, Impassable hazards, and deep water if it can't swim. */
export function blockersFor(levelId: number, tokenId: number): Segment[] {
  const swims = speedOf(tokenId, getTokenMover(tokenId)?.movement ?? "{}", "swimming") > 0;
  return [...moveBlockers(levelId), ...(swims ? [] : impassableEdges(listLastingAreas(levelId) as Hazard[], services.calendar.now(currentScope()), "deep"))];
}

/** A token's speed (feet a round) of one kind, with what changes it (boosts, then multipliers); never below 0. */
export function speedOf(tokenId: number, movement: string | Record<string, unknown>, type: MovementType = "walking"): number {
  if ((type === "walking" || type === "running") && standsIn(tokenId, "deep")) return speedOf(tokenId, movement, "swimming"); // in deep water: swimming
  // Feet a round (6 s): boosts are still in feet per round until they carry units. Use speedFps (feet per second).
  const base = feetPerSecond(asSpeed((typeof movement === "string" ? JSON.parse(movement || "{}") : movement)[type] ?? 0)) * 6;
  const target = `movement:${type}` as const;
  // Speed changes in their own units (unsaid: feet per round), worked out in feet per round.
  const changes = changesOn(tokenId).map((s) => ({
    ...s,
    boosts: s.boosts.map((b) => (b.target === target && b.unit ? { ...b, value: String(speedChangeFtPerRound(steady(b.value), b.unit)), unit: undefined } : b)),
    sets: s.sets?.map((x) => (x.target === target ? { ...x, value: speedChangeFtPerRound(x.value, x.unit) } : x)),
    caps: s.caps?.map((x) => (x.target === target ? { ...x, value: speedChangeFtPerRound(x.value, x.unit) } : x)),
  }));
  const ice = type === "walking" && standsIn(tokenId, "frozen") ? 0.5 : 1; // Frozen (ice): moving costs double
  return Math.max(0, Math.round(settled(base + steadyBoost(changes, target), changes, target).value * speedFactor(tokenId) * ice * 100) / 100);
}

/** A token's speed now (boosts, effects), in feet per second. */
export const speedFps = (tokenId: number, movement: string | Record<string, unknown>, type: MovementType = "walking") => speedOf(tokenId, movement, type) / 6;

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/**
 * A skill check for a token: d20 + the best attribute's modifier for the skill (attributes as boosted now) + every
 * boost on the skill (professions, statuses, effects), with advantage or disadvantage from anything granting it on
 * the skill or that attribute's checks.
 */
export function skillCheckFor(tokenId: number, skill: string, attributes: Attributes): RollSpec {
  const changes = changesOn(tokenId);
  const score = (a: Attribute) => settled((attributes[a] ?? 10) + steadyBoost(changes, `attribute:${a}`), changes, `attribute:${a}`).value;
  const attrs = ATTRIBUTES.filter((a) => SKILLS_BY_ATTRIBUTE[a].includes(skill));
  const best = attrs.reduce((b, a) => (modifier(score(a)) > modifier(score(b)) ? a : b), attrs[0]);
  const parts: RollPart[] = [{ formula: "1d20", source: `${cap(skill)} check` }];
  if (best) {
    const m = modifier(score(best));
    if (m !== 0) parts.push({ formula: String(m), source: `${cap(best)} ${score(best)} (${formatModifier(m)})` });
  }
  for (const s of changes) for (const b of s.boosts) if (b.target === `skill:${skill}` || b.target === "check") parts.push({ formula: b.value.replace(/^\+/, ""), source: s.source });
  const mode = combineModes("normal", changes, `skill:${skill}`, best ? [combineModes("normal", changes, `check:${best}`)] : []);
  const t = d20Tweaks(changes, [`skill:${skill}`, ...(best ? [`check:${best}` as const] : [])]);
  return { label: `${cap(skill)} check`, parts, mode, ...(t.reroll ? { reroll: t.reroll } : {}), ...(t.min ? { min: t.min } : {}) };
}

/** A saving throw for a token: d20 + the attribute's modifier (as boosted now), with advantage or disadvantage from anything granting it on that save. */
export function saveRollFor(tokenId: number, attr: Attribute, label: string): RollSpec {
  const changes = changesOn(tokenId);
  const t = db.prepare<[number], { character_id: number | null; creature_id: number | null }>("SELECT character_id, creature_id FROM run_tokens WHERE id = ?").get(tokenId);
  const row = t?.character_id
    ? db.prepare<[number], { attributes: string }>("SELECT attributes FROM run_character_sheets WHERE id = ?").get(t.character_id)
    : t?.creature_id ? db.prepare<[number], { attributes: string }>(`SELECT attributes FROM ${inPlay("creatures")} AS c WHERE id = ?`).get(t.creature_id) : undefined;
  const score = (JSON.parse(row?.attributes ?? "{}") as Partial<Attributes>)[attr] ?? 10;
  const boosted = settled(score + steadyBoost(changes, `attribute:${attr}`), changes, `attribute:${attr}`).value, m = modifier(boosted);
  const parts: RollPart[] = [{ formula: "1d20", source: `${cap(attr)} save` }];
  if (m !== 0) parts.push({ formula: String(m), source: `${cap(attr)} ${boosted} (${formatModifier(m)})` });
  for (const s of changes) for (const b of s.boosts) if (b.target === "save" || b.target === `save:${attr}`) parts.push({ formula: b.value.replace(/^\+/, ""), source: s.source });
  const tw = d20Tweaks(changes, [`save:${attr}`]);
  return { label, parts, mode: combineModes("normal", changes, `save:${attr}`), ...(tw.reroll ? { reroll: tw.reroll } : {}), ...(tw.min ? { min: tw.min } : {}) };
}
