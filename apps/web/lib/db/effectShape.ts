import { Effect } from "@tew/domain";

/**
 * Effects as stored in JSON (an action's or a hazard's own copy of an effect, effects on tokens): snake_case keys, as
 * the app's types have them, and the domain's camelCase. The domain's types are the app's with camelCase keys (checked
 * by tests/domain/parity.ts), so the conversion is the keys alone, all the way down; effects have no records keyed by
 * data, so no key is ever data. Older copies also stored five flags as 0 / 1 and a `saves_needed` nothing reads.
 */
const toCamel = (k: string) => k.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
const toSnake = (k: string) => k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const keys = (rename: (k: string) => string) => {
  const walk = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(walk) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [rename(k), walk(x)])) : v;
  return walk;
};
const FLAGS = ["save_action", "ends_on_damage", "ends_on_attack", "ends_on_trigger", "concentration"];

/** A stored effect as the domain's Effect (validated; defaults filled in). */
export function effectFromRow(raw: unknown): Effect {
  const r: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  delete r.saves_needed;
  for (const f of FLAGS) if (typeof r[f] === "number") r[f] = r[f] === 1;
  return Effect.parse(keys(toCamel)(r));
}

/** Modifier fields stored the domain's way already (E2 moves them field by field). */
const STORED_AS_DOMAIN = new Set(["conditionOn", "saveHalves", "damageTo", "amountMod", "savePct", "saveAttr", "saveDc", "damageType"]);

/** The domain's Effect as stored: its lifecycle as the domain has it (since E1), its modifiers' other fields in snake_case (until E2). */
export const effectToRow = (e: Effect): Record<string, unknown> => ({ ...e, modifiers: keys((k) => (STORED_AS_DOMAIN.has(k) ? k : toSnake(k)))(e.modifiers) });
