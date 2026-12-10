/**
 * The effect catalogue as stored (the effects table): read, saved, and seeded at start-up (the built-ins, then the
 * seeded effects). The app reaches it through services.effects (the ratchet bars app/ from this file); effects on
 * tokens, strain, standing effects and copies stay in lib/db/effects.ts for their own steps.
 */
import { cache } from "react"; // read once per render (P4-2): React keeps the answer for one server render only
import { LIFECYCLE_COLUMNS, LIFECYCLE_FLAGS, db, lifecycleKey } from "@/lib/db/connection";
import { SEEN, seenBy } from "@/lib/db/campaignRows";
import { from, pinFromKey, pinKey, runPin, type Pin } from "@/lib/db/versions";
import { NEW_EFFECT_LIFECYCLE, forRounds } from "@tew/engine/effects";
import type { Effect, Modifier, Lifecycle, Duration } from "@tew/engine/effects";
import { BUILTIN_PIECES, BUILTIN_EFFECTS } from "@tew/engine/builtinEffects";
import { SEEDED_EFFECTS, compileSeed } from "@/lib/seedEffects";
import { ftPerSec } from "@/lib/speed";

type EffectRow = Omit<Effect, "modifiers"> & { modifiers: string };

/** A row of the effects table as an Effect: its lifecycle columns as the domain's fields (flags as booleans). */
const parseEffect = (r: EffectRow): Effect => {
  const row = r as unknown as Record<string, unknown>, e: Record<string, unknown> = { id: row.id, name: row.name, description: row.description, builtin: row.builtin };
  for (const [column] of LIFECYCLE_COLUMNS) e[lifecycleKey(column)] = LIFECYCLE_FLAGS.has(column) ? row[column] === 1 : column === "duration" ? JSON.parse(row[column] as string) : row[column];
  return { ...(e as unknown as Effect), modifiers: JSON.parse(row.modifiers as string) as Modifier[] };
};

/** Every catalog effect; an aura's (or trigger's) effect filled in as `given` (one level, so they can't loop). Read once per render. */
export const listEffectDefs = (at: Pin): Effect[] => listEffectDefsAt(pinKey(at));
const listEffectDefsAt = cache((key: string) => listEffectDefsNow(pinFromKey(key)));
/** A world's effects (at a pinned version, in a campaign or run), and in a campaign its own too. */
function listEffectDefsNow(at: Pin): Effect[] {
  const raw = db.prepare<[number, number], EffectRow>(`SELECT * FROM ${from("effects", at)} AS effects WHERE world_id = ? AND ${SEEN} ORDER BY name`).all(at.worldId, seenBy(at.campaignId)).map(parseEffect);
  const gives = (m: Modifier) => m.kind === "aura" || (m.kind === "trigger" && !!m.effect);
  if (!raw.some((e) => e.modifiers.some(gives))) return raw;
  const given = (id: number) => { const e = raw.find((x) => x.id === id); return e ? (e) : undefined; };
  return raw.map((e) => ({ ...e, modifiers: e.modifiers.map((m) => (gives(m) ? { ...m, given: given((m as { effect: number }).effect) } : m)) }));
}

/**
 * By id (its aura's or trigger's `given` filled from the same effects): as play sees it unless told where; one play
 * doesn't have (another world's, or not published yet), as it is now in its own world.
 */
export function getEffectDef(id: number, at: Pin = runPin()): Effect | undefined {
  const found = listEffectDefs(at).find((e) => e.id === id);
  if (found) return found;
  const w = effectWorld(id);
  return w === undefined ? undefined : listEffectDefs({ worldId: w.w, ...(w.c !== null ? { campaignId: w.c } : {}) }).find((e) => e.id === id);
}

const effectWorld = cache((id: number) => db.prepare<[number], { w: number; c: number | null }>("SELECT world_id AS w, campaign_id AS c FROM effects WHERE id = ?").get(id));

/** A catalog effect as it's put on a creature (what the round engine and effectInstances keep). */
export function effectToApply(effectId: number): Effect | undefined {
  const e = getEffectDef(effectId);
  return e ? (e) : undefined;
}

/**
 * Inserts when id is null, otherwise updates; returns the id. Lifecycle fields left out keep what the effect had (a
 * new one: the defaults, lasting 1 round).
 */
export function saveEffectDef(id: number | null, e: Pick<Effect, "name" | "description" | "modifiers"> & Partial<Lifecycle & { duration: Duration; builtin: string }>, worldId = 1, campaignId?: number): number {
  const was = id === null ? undefined : db.prepare<[number], EffectRow>("SELECT * FROM effects WHERE id = ?").get(id);
  const life = Object.fromEntries(LIFECYCLE_COLUMNS.map(([column]) => {
    const key = lifecycleKey(column), given = (e as Record<string, unknown>)[key], kept = (was as Record<string, unknown> | undefined)?.[column];
    if (column === "duration") return [column, given !== undefined ? JSON.stringify(given) : kept ?? JSON.stringify(forRounds(1).duration)]; // kept as JSON
    const v = given ?? kept ?? NEW_EFFECT_LIFECYCLE[key as keyof typeof NEW_EFFECT_LIFECYCLE];
    return [column, typeof v === "boolean" ? (v ? 1 : 0) : v]; // the table keeps flags as 1 / 0
  }));
  const params = { ...life, name: e.name, description: e.description, builtin: e.builtin ?? was?.builtin ?? "", modifiers: JSON.stringify(e.modifiers.map((m) => (m.kind === "aura" || m.kind === "trigger" ? { ...m, given: undefined } : m))) };
  const cols = ["name", "description", "modifiers", "builtin", ...LIFECYCLE_COLUMNS.map(([column]) => column)];
  if (id === null) return Number(db.prepare(`INSERT INTO effects (${cols.join(", ")}, world_id, campaign_id) VALUES (${cols.map((c) => `@${c}`).join(", ")}, @worldId, @campaignId)`).run({ ...params, worldId, campaignId: campaignId ?? null }).lastInsertRowid);
  db.prepare(`UPDATE effects SET ${cols.map((c) => `${c} = @${c}`).join(", ")} WHERE id = @id`).run({ ...params, id });
  return id;
}

/** The built-in effects, each seeded once (by key); one sharing its name with an effect the GM made is left out. Their rules follow the code. */
function seedBuiltinEffects(): void {
  const have = new Set(db.prepare<[], { builtin: string }>("SELECT builtin FROM effects WHERE builtin != ''").all().map((r) => r.builtin));
  const names = new Set(db.prepare<[], { name: string }>("SELECT name FROM effects WHERE builtin = ''").all().map((r) => r.name.toLowerCase()));
  db.transaction(() => {
    for (const e of BUILTIN_EFFECTS) {
      if (have.has(e.key)) db.prepare("UPDATE effects SET modifiers = ? WHERE builtin = ?").run(JSON.stringify(e.modifiers), e.key); // names, rounds and saves stay the GM's
      else if (!names.has(e.name.toLowerCase())) saveEffectDef(null, { name: e.name, description: e.description, modifiers: e.modifiers, builtin: e.key });
    }
  })();
}

/** Adds each seeded effect not added before (one the GM already has by that name counts as added). */
export function seedCatalogEffects(): void {
  const done = new Set(db.prepare<[], { name: string }>("SELECT name FROM seeded_effects").all().map((r) => r.name));
  const todo = SEEDED_EFFECTS.filter((e) => !done.has(e.name));
  if (!todo.length) return;
  db.transaction(() => {
    const idOf = (name: string) => db.prepare<[string], { id: number }>("SELECT id FROM effects WHERE name = ? COLLATE NOCASE").get(name)?.id ?? -1;
    // An effect a rule names: by name, else a built-in piece of that name (Sickly, Hampered), added if it isn't there.
    const named = (name: string) => {
      const piece = BUILTIN_PIECES.find((p) => p.name.toLowerCase() === name.toLowerCase());
      if (idOf(name) !== -1 || !piece) return idOf(name);
      return db.prepare<[string], { id: number }>("SELECT id FROM effects WHERE builtin = ?").get(piece.key)?.id ?? saveEffectDef(null, { name: piece.name, description: piece.description, modifiers: piece.modifiers, builtin: piece.key });
    };
    for (const e of todo) {
      if (idOf(e.name) === -1) {
        const { modifiers, lifecycle } = compileSeed(e, named, (m) => (idOf(m.name) !== -1 ? idOf(m.name) : saveEffectDef(null, { name: m.name, description: "Made by an effect's rule.", modifiers: m.modifiers, duration: m.duration, reapply: m.reapply, stackLimit: m.stackLimit })));
        saveEffectDef(null, { name: e.name, description: e.description, modifiers, ...lifecycle });
      }
      db.prepare("INSERT INTO seeded_effects (name) VALUES (?)").run(e.name);
    }
  })();
}

/** The built-ins, then the seeded catalog effects: at start-up, and after a campaign import. */
export function settleEffects(): void {
  seedBuiltinEffects();
  seedCatalogEffects();
  settleSpeeds();
}

/** Old speeds (plain numbers, feet per round) become distance over time: feet per second (30 → 5 ft/s). Idempotent. */
export function settleSpeeds(): void {
  for (const table of ["creatures"] as const) { // characters' movement is their template's (P5b-7d-2b-1)
    for (const r of db.prepare<[], { id: number; movement: string }>(`SELECT id, movement FROM ${table}`).all()) {
      const raw = JSON.parse(r.movement || "{}") as Record<string, unknown>;
      if (!Object.values(raw).some((v) => typeof v === "number")) continue;
      const next = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, typeof v === "number" ? ftPerSec(Math.round((v / 6) * 100) / 100) : v]));
      db.prepare(`UPDATE ${table} SET movement = ? WHERE id = ?`).run(JSON.stringify(next), r.id);
    }
  }
}
