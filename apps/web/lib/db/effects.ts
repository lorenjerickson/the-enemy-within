import { cache } from "react"; // read once per render (P4-2): React keeps the answer for one server render only
import { db } from "@/lib/db/connection";
import { runOneUntilConverted, untilConvertedRun } from "@/lib/db/runState";
import { afterLeaving, landingRounds, reapplied, roundsLeftText, type WhenEnds } from "@tew/engine/effects";
import type { Effect, EffectInstance } from "@tew/engine/effects";
import { getEffectDef } from "@/lib/db/effectCatalog";
import { byId, from, inPlay, pinFromKey, pinKey, runPin, type Pin } from "@/lib/db/versions";
import type { Attribute } from "@/lib/attributes";
import { listCharacterRankIds } from "@/lib/db/professions";

// ---------- Effects and modifiers (Poisoned…) ----------

/** The catalog effects an item gives whoever has it equipped, or a creature always has (its "standing" effects). */
/**
 * An effect a use holds (backlog W): the catalog effect it came from, and its own copy (tuned, maybe). An item's
 * also says what happens to it when the item is unequipped (`whenEnds`, E6-4); a creature's never ends (innate).
 */
export type EffectUse = { id: number; copy?: Effect; whenEnds?: WhenEnds };
/** A use's effects as stored: older ones are bare catalog ids. */
export const usesOf = (json: string): EffectUse[] => (JSON.parse(json || "[]") as (number | EffectUse)[]).map((u) => (typeof u === "number" ? { id: u } : u));
/** A literal copy of a catalog effect as it is now (nothing shared with the catalog's). */
export const catalogCopy = (id: number): Effect | undefined => { const e = getEffectDef(id); return e ? (JSON.parse(JSON.stringify(e)) as Effect) : undefined; };
/** Uses keep the copies they had; ones newly added get a copy of the catalog effect as it is now. */
export const withCopies = <T extends EffectUse>(next: T[], was: EffectUse[] = [], same: (a: EffectUse, b: T) => boolean = (a, b) => a.id === b.id): (T & { copy?: Effect })[] =>
  next.map((u) => { const had = was.find((w) => same(w, u))?.copy; const copy = u.copy ?? had ?? catalogCopy(u.id); return copy ? { ...u, copy } : u; });

const standingTable = (owner: { item_id: number } | { creature_id: number }) => ("item_id" in owner ? ["items", owner.item_id] : ["creatures", owner.creature_id]) as [string, number];

/** An item's (while equipped) or a creature's (always) effects, each with its copy. */
export function getStandingUses(owner: { item_id: number } | { creature_id: number }, at: Pin = runPin()): EffectUse[] {
  return standingUsesOf(...standingTable(owner), pinKey(at));
}
const standingUsesOf = cache((table: string, id: number, key: string): EffectUse[] => usesOf( // read once per render; as play sees it unless told where
  db.prepare<[number], { effects: string }>(`SELECT effects FROM ${byId(table as "items" | "creatures", pinFromKey(key))} AS t WHERE id = ?`).get(id)?.effects ?? "[]"));

/** Their catalog ids (what the editors pick). */
export const getStandingEffects = (owner: { item_id: number } | { creature_id: number }): number[] => getStandingUses(owner).map((u) => u.id);

/** Sets them by catalog id: kept ones keep their copies, new ones are copied from the catalog now. */
export function setStandingEffects(owner: { item_id: number } | { creature_id: number }, effects: number[] | EffectUse[]): void {
  const [table, id] = standingTable(owner);
  const was = getStandingUses(owner, { worldId: 0 }); // the working state's (what's being edited): no version
  const next = (effects as (number | EffectUse)[]).map((u) => (typeof u === "number" ? { id: u } : u))
    // an item's grant keeps what it says about unequipping; a new one says "ends" (today's behaviour) until the form asks (E6-6)
    .map((u) => ("item_id" in owner ? { ...u, whenEnds: u.whenEnds ?? was.find((w) => w.id === u.id)?.whenEnds ?? ("ends" as const) } : u));
  db.prepare<[string, number]>(`UPDATE ${table} SET effects = ? WHERE id = ?`).run(JSON.stringify(withCopies(next, was)), id);
}

/**
 * Removes an effect from the catalog. Actions, items and creatures that have it keep their own copies (backlog W);
 * one without a copy (from before copies) loses it.
 */
export function removeEffectDef(id: number): void {
  db.transaction(() => {
    db.prepare<[number]>("DELETE FROM effects WHERE id = ?").run(id);
    for (const a of db.prepare<[], { id: number; effects: string }>("SELECT id, effects FROM actions WHERE effects != '[]'").all()) {
      const list = (JSON.parse(a.effects) as (EffectUse & { on: string })[]).filter((c) => c.id !== id || c.copy);
      db.prepare("UPDATE actions SET effects = ? WHERE id = ?").run(JSON.stringify(list), a.id);
    }
    for (const table of ["items", "creatures"]) for (const r of db.prepare<[], { id: number; effects: string }>(`SELECT id, effects FROM ${table} WHERE effects != '[]'`).all()) {
      db.prepare(`UPDATE ${table} SET effects = ? WHERE id = ?`).run(JSON.stringify(usesOf(r.effects).filter((u) => u.id !== id || u.copy)), r.id);
    }
  })();
}

const strainOwner = (tokenId: number) => {
  const t = db.prepare<[number], { character_id: number | null }>("SELECT character_id FROM run_tokens WHERE id = ?").get(tokenId);
  return t?.character_id ? `c:${t.character_id}` : `t:${tokenId}`;
};

/** A token's strain points, by attribute. */
export function getStrain(tokenId: number): Partial<Record<Attribute, number>> {
  return Object.fromEntries(db.prepare<[string], { attribute: Attribute; points: number }>("SELECT attribute, points FROM run_strain WHERE owner = ?").all(strainOwner(tokenId)).map((r) => [r.attribute, r.points]));
}

/** Adds strain points to one of a token's attributes (negative: takes them off, not below none); returns the points now. */
export function addStrain(tokenId: number, attribute: Attribute, points: number): number {
  const owner = strainOwner(tokenId), now = Math.max(0, (getStrain(tokenId)[attribute] ?? 0) + points);
  if (now) db.prepare("INSERT INTO run_strain (run_id, owner, attribute, points) VALUES ((SELECT run_id FROM run_tokens WHERE id = ?), ?, ?, ?) ON CONFLICT (owner, attribute) DO UPDATE SET points = excluded.points").run(tokenId, owner, attribute, now);
  else db.prepare("DELETE FROM run_strain WHERE owner = ? AND attribute = ?").run(owner, attribute);
  return now;
}

/** Rest drains everyone's strain: a short rest 1 point per attribute, a long rest all but 1. */
export function restStrain(kind: "short" | "long"): void {
  db.transaction(() => {
    const run = Number(runOneUntilConverted().runId); // TRANSITIONAL: the run resting (goes by P5b-7d-6)
    db.prepare(kind === "short" ? "UPDATE run_strain SET points = points - 1 WHERE run_id = ?" : "UPDATE run_strain SET points = MIN(points, 1) WHERE run_id = ?").run(run);
    db.prepare("DELETE FROM run_strain WHERE points <= 0").run();
  })();
}

/** A level's aura passes, as "token:effect". */
export function listAuraPasses(levelId: number): Set<string> {
  return new Set(db.prepare<[number], { token_id: number; effect_id: number }>(`SELECT token_id, effect_id FROM run_aura_passes WHERE level_id = ? AND run_id = ${untilConvertedRun()}`).all(levelId).map((r) => `${r.token_id}:${r.effect_id}`));
}

export function saveAuraPasses(levelId: number, passes: Set<string>): void {
  db.transaction(() => {
    db.prepare<[number]>(`DELETE FROM run_aura_passes WHERE level_id = ? AND run_id = ${untilConvertedRun()}`).run(levelId);
    const insert = db.prepare("INSERT OR IGNORE INTO run_aura_passes (run_id, level_id, token_id, effect_id) VALUES ((SELECT run_id FROM run_tokens WHERE id = @t), @level, @t, @effect)");
    for (const k of passes) { const [t, c] = k.split(":").map(Number); insert.run({ level: levelId, t, effect: c }); }
  })();
}

/** The effects on a level's tokens, by token id. */
export function listEffectInstances(levelId: number): Map<number, EffectInstance[]> {
  const out = new Map<number, EffectInstance[]>();
  for (const r of db.prepare<[number], { id: number; token_id: number; effect: string; rounds_left: number | null; by_token: number | null; aura: number | null; area: number | null; when_ends: WhenEnds | null }>(`SELECT id, token_id, effect, rounds_left, by_token, aura, area, when_ends FROM run_effect_instances WHERE level_id = ? AND run_id = ${untilConvertedRun()} ORDER BY id`).all(levelId)) {
    out.set(r.token_id, [...(out.get(r.token_id) ?? []), { id: r.id, effect: JSON.parse(r.effect) as Effect, roundsLeft: r.rounds_left, by: r.by_token, ...(r.aura != null ? { aura: r.aura } : {}), ...(r.area != null ? { area: r.area } : {}), ...(r.when_ends != null ? { whenEnds: r.when_ends } : {}) }]);
  }
  return out;
}

/** Replaces a level's effects with these (after a round, or time passing). */
export function saveEffectInstances(levelId: number, all: Map<number, EffectInstance[]>): void {
  db.transaction(() => {
    db.prepare<[number]>(`DELETE FROM run_effect_instances WHERE level_id = ? AND run_id = ${untilConvertedRun()}`).run(levelId);
    const insert = db.prepare("INSERT INTO run_effect_instances (run_id, level_id, token_id, effect_id, effect, rounds_left, by_token, aura, area, when_ends) VALUES ((SELECT run_id FROM run_tokens WHERE id = @t), @level, @t, @effect_id, @effect, @rounds, @by, @aura, @area, @ends)");
    for (const [tokenId, list] of all) for (const a of list) if (a.roundsLeft === null || a.roundsLeft > 0)
      insert.run({ level: levelId, t: tokenId, effect_id: a.effect.id, effect: JSON.stringify(a.effect), rounds: a.roundsLeft, by: a.by, aura: a.aura ?? null, area: a.area ?? null, ends: a.whenEnds ?? null });
  })();
}

/**
 * Takes off what an area put on a token while it was in it (it has left), but for those its grant says "run" (E6-5):
 * they stay, counting down their own duration. Returns the names taken off, and those kept with what's left of them.
 */
export function leaveAreaEffectInstances(levelId: number, tokenId: number, area: number): { off: string[]; kept: { name: string; left: string }[] } {
  const all = listEffectInstances(levelId), list = all.get(tokenId) ?? [];
  const within = list.filter((a) => a.area === area);
  if (!within.length) return { off: [], kept: [] };
  all.set(tokenId, list.flatMap((a) => { if (a.area !== area) return [a]; const kept = afterLeaving(a); return kept ? [kept] : []; }));
  saveEffectInstances(levelId, all);
  return {
    off: within.filter((a) => !afterLeaving(a)).map((a) => a.effect.name),
    kept: within.flatMap((a) => { const k = afterLeaving(a); return k ? [{ name: a.effect.name, left: roundsLeftText(k) }] : []; }),
  };
}

/** Puts an effect on a token (again: by its re-application rule); returns whether anything changed. */
export function addEffectInstance(levelId: number, tokenId: number, effect: Effect, by: number | null, within?: { area: number; whenEnds: WhenEnds }): boolean {
  const area = within?.area;
  const all = listEffectInstances(levelId);
  if (area != null) { // while in this area: once (no rounds); it comes off as they leave
    const list = all.get(tokenId) ?? [];
    if (list.some((a) => a.area === area && a.effect.id === effect.id)) return false;
    all.set(tokenId, [...list, { effect, roundsLeft: null, by, area, whenEnds: within!.whenEnds }]);
    saveEffectInstances(levelId, all);
    return true;
  }
  const r = reapplied(all.get(tokenId) ?? [], effect, landingRounds(effect), by);
  if (!r.applied) return false;
  all.set(tokenId, r.list);
  saveEffectInstances(levelId, all);
  return true;
}

/** Takes an effect off; returns its level. */
export function removeEffectInstance(id: number): number | undefined {
  const levelId = db.prepare<[number], { level_id: number }>("SELECT level_id FROM run_effect_instances WHERE id = ?").get(id)?.level_id;
  db.prepare<[number]>("DELETE FROM run_effect_instances WHERE id = ?").run(id);
  return levelId;
}

/** Levels with effects on anyone (for time passing out of an encounter). */
export function levelsWithEffectInstances(): number[] {
  return db.prepare<[], { level_id: number }>("SELECT DISTINCT level_id FROM run_effect_instances").all().map((r) => r.level_id);
}

/**
 * A hazard stops (switched off, removed, run out): its effects on whoever was inside end as if they had left it (E6-5:
 * those its grant says "run" stay, counting down their own duration).
 */
export function endAreaEffects(area: number): void {
  for (const levelId of levelsWithEffectInstances()) {
    const all = listEffectInstances(levelId);
    let changed = false;
    for (const [tokenId, list] of all) {
      if (!list.some((a) => a.area === area)) continue;
      changed = true;
      all.set(tokenId, list.flatMap((a) => { if (a.area !== area) return [a]; const kept = afterLeaving(a); return kept ? [kept] : []; }));
    }
    if (changed) saveEffectInstances(levelId, all);
  }
}

/** A character's rank modifiers to one target, e.g. "skill:sleight of hand", each with the rank that gives it. */
export function characterModifiers(characterId: number, target: string): { rank: string; value: string }[] {
  const q = db.prepare<[number, string], { rank: string; value: string }>(
    `SELECT r.name AS rank, m.value FROM ${inPlay("ranks")} r JOIN ${from("rank_modifiers", runPin())} m ON m.rank_id = r.id WHERE r.id = ? AND m.target = ?`,
  );
  return listCharacterRankIds(characterId).flatMap((pid) => q.all(pid, target)); // every rank held (cumulative)
}
