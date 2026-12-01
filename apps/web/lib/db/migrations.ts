// One-time data migrations: older campaigns' data brought up to date. Run at start-up (runMigrations), after the
// tables exist (lib/db/connection.ts). Each either checks for itself whether there's anything to do, or runs once only
// (`once`, recorded in migrations_done).
import { db } from "@/lib/db/connection";

import { oldModifiers, saveEffectDef, settleEffects, type OldEffectDef } from "@/lib/db/effects";
import type { Modifier } from "@/lib/conditions";
import { getCondition, usesOf, withCopies, type EffectUse } from "@/lib/db/effects";
import { hazardFromTrap } from "@/lib/hazards";
import type { Trap } from "@/lib/traps";
import type { Boost, RollGrant } from "@/lib/actions";

/** Runs a migration the first time only. */
function once(name: string, run: () => void): void {
  if (db.prepare("SELECT 1 FROM migrations_done WHERE name = ?").get(name)) return;
  run();
  db.prepare("INSERT OR IGNORE INTO migrations_done (name) VALUES (?)").run(name);
}

let ran = false;
/** Brings an older campaign's data up to date (once per process). */
export function runMigrations(): void {
  if (ran) return;
  ran = true;
  // These run in the order they were written (each may rely on the one before: E3b-3 on E3b-2's single list).
  // Once (E1, 2026-11-30): effects stored as JSON (copies on actions, items, creature kinds; hazards' and statuses'
  // effects; effects on tokens; a round in progress) get their lifecycle in the domain's words and booleans. An effect
  // object is one with `rounds` and no `kind` (modifiers have a kind; their own save fields move with E2).
  once("effect lifecycle in the domain's words (E1)", () => {
    const FLAGS = new Set(["save_action", "ends_on_damage", "ends_on_attack", "ends_on_trigger", "concentration"]);
    const camel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
    const LIFE = new Set(["save_attr", "save_dc", "apply_save_attr", "apply_save_dc", "apply_save_outcome", "save_when", "stack_limit", ...FLAGS]);
    const walk = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(walk);
      if (!v || typeof v !== "object") return v;
      const o = v as Record<string, unknown>, isEffect = "rounds" in o && !("kind" in o);
      return Object.fromEntries(Object.entries(o).filter(([k]) => !(isEffect && k === "saves_needed")).map(([k, x]) =>
        isEffect && LIFE.has(k) ? [camel(k), FLAGS.has(k) && typeof x === "number" ? x === 1 : x] : [k, walk(x)]));
    };
    const COLUMNS: [string, string][] = [["actions", "conditions"], ["items", "effects"], ["creature_kinds", "effects"], ["hazards", "spec"],
      ["token_afflictions", "effect"], ["token_statuses", "status"], ["encounters", "pending"], ["encounters", "replay"], ["encounters", "stories"]];
    for (const [table, column] of COLUMNS) {
      if (!db.prepare<[string], { n: number }>(`SELECT 1 AS n FROM pragma_table_info('${table}') WHERE name = ?`).get(column)) continue;
      for (const r of db.prepare<[], { id: unknown; v: string | null }>(`SELECT rowid AS id, ${column} AS v FROM ${table} WHERE ${column} IS NOT NULL`).all()) {
        const next = JSON.stringify(walk(JSON.parse(r.v!)));
        if (next !== r.v) db.prepare(`UPDATE ${table} SET ${column} = ? WHERE rowid = ?`).run(next, r.id);
      }
    }
  });

  // Once (E2a, 2026-12-01): stored modifiers' trigger fields in the domain's words: the effects table's own modifiers,
  // and every `modifiers` list inside stored JSON (effect copies, hazards, effects on tokens, encounters), at any depth.
  once("modifier trigger fields in the domain's words (E2a)", () => renameModifierFields({
    condition_on: "conditionOn", save_halves: "saveHalves", damage_to: "damageTo", amount_mod: "amountMod", save_pct: "savePct",
  }));

  // Once (E2b, 2026-12-01): stored modifiers' own saves (periodic and trigger) in the domain's words.
  once("modifier saves in the domain's words (E2b)", () => renameModifierFields({ save_attr: "saveAttr", save_dc: "saveDc" }));

  // Once (E2c, 2026-12-01): stored modifiers' damage types in the domain's words (actions, items and hazards keep theirs).
  once("modifier damage types in the domain's words (E2c)", () => renameModifierFields({ damage_type: "damageType" }));

  // Once (E3b-2, 2026-12-01): an effect as it landed (on a token, in a status, a hazard, a trigger's given effect…) kept its
  // rules per catalog effect (`effects: [{ id, name, description, modifiers }]`); now one `modifiers` list, as the domain's.
  once("an effect's rules in one list (E3b-2)", () => {
    const walk = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(walk);
      if (!v || typeof v !== "object") return v;
      const o = v as Record<string, unknown>, list = o.effects;
      const nested = "rounds" in o && Array.isArray(list) && list.length > 0 && list.every((e) => e && typeof e === "object" && "modifiers" in e);
      const out = Object.fromEntries(Object.entries(o).filter(([k]) => !(nested && k === "effects")).map(([k, x]) => [k, walk(x)]));
      return nested ? { ...out, modifiers: (list as { modifiers: unknown[] }[]).flatMap((e) => walk(e.modifiers) as unknown[]) } : out;
    };
    const COLUMNS: [string, string][] = [["actions", "conditions"], ["actions", "statuses"], ["items", "effects"], ["creature_kinds", "effects"], ["hazards", "spec"],
      ["token_afflictions", "effect"], ["token_statuses", "status"], ["encounters", "pending"], ["encounters", "replay"], ["encounters", "stories"]];
    for (const [table, column] of COLUMNS) {
      if (!db.prepare<[string], { n: number }>(`SELECT 1 AS n FROM pragma_table_info('${table}') WHERE name = ?`).get(column)) continue;
      for (const r of db.prepare<[], { id: unknown; v: string | null }>(`SELECT rowid AS id, ${column} AS v FROM ${table} WHERE ${column} IS NOT NULL`).all()) {
        const next = JSON.stringify(walk(JSON.parse(r.v!)));
        if (next !== r.v) db.prepare(`UPDATE ${table} SET ${column} = ? WHERE rowid = ?`).run(next, r.id);
      }
    }
  });

  // Once (E3b-3, 2026-12-01): an effect as it landed (on a token, in a status, a hazard, a trigger's given effect…) didn't say
  // how long it lasts: only effects lasting rounds land, so each now says so (`duration: "rounds"`), explicitly; E6 replaces the form.
  once("landed effects say their duration (E3b-3)", () => {
    const walk = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(walk);
      if (!v || typeof v !== "object") return v;
      const o = Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, walk(x)]));
      return "rounds" in o && Array.isArray(o.modifiers) && !("duration" in o) ? { ...o, duration: "rounds" } : o;
    };
    const COLUMNS: [string, string][] = [["actions", "conditions"], ["items", "effects"], ["creature_kinds", "effects"], ["hazards", "spec"],
      ["token_afflictions", "effect"], ["token_statuses", "status"], ["encounters", "pending"], ["encounters", "replay"], ["encounters", "stories"]];
    for (const [table, column] of COLUMNS) {
      if (!db.prepare<[string], { n: number }>(`SELECT 1 AS n FROM pragma_table_info('${table}') WHERE name = ?`).get(column)) continue;
      for (const r of db.prepare<[], { id: unknown; v: string | null }>(`SELECT rowid AS id, ${column} AS v FROM ${table} WHERE ${column} IS NOT NULL`).all()) {
        const next = JSON.stringify(walk(JSON.parse(r.v!)));
        if (next !== r.v) db.prepare(`UPDATE ${table} SET ${column} = ? WHERE rowid = ?`).run(next, r.id);
      }
    }
  });

  // Once: the first version's effects (effect_defs) become conditions, each applying an effect of the same name (same
  // ids, so actions and effects already on creatures still point at them); actions' "effects" become "conditions".
  // (Then migrateConditions turns those into effects.)
  {
    const hasOld = db.prepare<[], { n: number }>("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = 'effect_defs'").get()!.n > 0;
    if (hasOld) {
      db.transaction(() => {
        const old = db.prepare<[], Omit<OldEffectDef, "boosts" | "roll_grants"> & { boosts: string; roll_grants: string }>("SELECT * FROM effect_defs").all()
          .map((r) => ({ ...r, boosts: JSON.parse(r.boosts), roll_grants: JSON.parse(r.roll_grants) }) as OldEffectDef);
        for (const o of old) {
          db.prepare("INSERT INTO effects (id, name, description, modifiers) VALUES (?, ?, '', ?)").run(o.id, o.name, JSON.stringify(oldModifiers(o)));
          db.prepare("INSERT INTO conditions (id, name, description, effects, rounds, save_attr, save_dc) VALUES (?, ?, ?, ?, ?, ?, ?)").run(o.id, o.name, o.description, JSON.stringify([o.id]), o.rounds, o.save_attr, o.save_dc);
        }
        db.prepare("UPDATE actions SET conditions = effects WHERE effects != '[]' AND conditions = '[]'").run();
        db.exec("ALTER TABLE effect_defs RENAME TO effect_defs_migrated"); // kept, but never migrated again
      })();
    }
  }

  // Once per action: its own boosts and roll effects become a condition (named after it) applying an effect of the
  // same name, on whoever it was for; health boosts become an instant heal. Its lists are then emptied, so this ran
  // only for actions saved before conditions existed. (Then migrateConditions turns those into effects.)
  // Once only: the action interview saves boosts again (Defend, Aid, Heal); left running, it would turn them into effects.
  once("action-boosts-to-conditions", () => {
    type Row = { id: number; name: string; boosts: string; roll_grants: string; duration_amount: number; duration_unit: string; conditions: string };
    const per: Record<string, number> = { round: 1, turn: 1, minute: 10, hour: 600, day: 14400, "short rest": 600, "long rest": 4800 };
    const rows = db.prepare<[], Row>("SELECT id, name, boosts, roll_grants, duration_amount, duration_unit, conditions FROM actions WHERE boosts != '[]' OR roll_grants != '[]'").all();
    if (rows.length) db.transaction(() => {
      for (const r of rows) {
        const boosts: Boost[] = JSON.parse(r.boosts), grants: RollGrant[] = JSON.parse(r.roll_grants), granted: { id: number; on: "self" | "target" }[] = JSON.parse(r.conditions);
        const sides = (["target", "self"] as const).filter((on) => boosts.some((b) => (b.on ?? "self") === on) || grants.some((g) => (g.on ?? "self") === on));
        for (const on of sides) {
          const modifiers: Modifier[] = [
            ...boosts.filter((b) => (b.on ?? "self") === on).map((b): Modifier => (b.target === "health" ? { kind: "instant", value: b.value.replace(/^\+/, ""), heal: true, damageType: "" } : { kind: "boost", target: b.target, value: b.value })),
            ...grants.filter((g) => (g.on ?? "self") === on).map((g): Modifier => ({ kind: "roll", roll: g.roll, mode: g.mode })),
          ];
          const name = sides.length > 1 && on === "self" ? `${r.name} (self)` : r.name;
          const rounds = Math.max(1, (per[r.duration_unit] ?? 1) * Math.max(1, r.duration_amount));
          const effect = saveEffectDef(null, { name, description: `From ${r.name}.`, modifiers });
          granted.push({ id: Number(db.prepare("INSERT INTO conditions (name, description, effects, rounds, save_attr, save_dc) VALUES (?, ?, ?, ?, '', 12)").run(name, `From ${r.name}.`, JSON.stringify([effect]), rounds).lastInsertRowid), on });
        }
        db.prepare("UPDATE actions SET boosts = '[]', roll_grants = '[]', conditions = ? WHERE id = ?").run(JSON.stringify(granted), r.id);
      }
    })();
  });

  // Last, once every table exists: the retired conditions become effects, and the built-in effects are seeded.
  settleEffects();
  trapsToHazards(); // traps become dormant hazards (backlog X): nothing to do once map_traps is empty
  // Effects copied into each use (backlog W): every action, item and creature gets its own copy of the catalog effects
  // it has, as they are now, so later catalog edits don't reach it. Once; after an import, uses without one get one too.
  once("effect-copies", effectCopies);
}

/** Every action's, item's and creature's effects without a copy get one (the catalog effect as it is now). */
export function effectCopies(): void {
  db.transaction(() => {
    for (const a of db.prepare<[], { id: number; conditions: string }>("SELECT id, conditions FROM actions WHERE conditions != '[]'").all()) {
      db.prepare("UPDATE actions SET conditions = ? WHERE id = ?").run(JSON.stringify(withCopies(JSON.parse(a.conditions) as EffectUse[])), a.id);
    }
    for (const table of ["items", "creature_kinds"]) for (const r of db.prepare<[], { id: number; effects: string }>(`SELECT id, effects FROM ${table} WHERE effects != '[]'`).all()) {
      db.prepare(`UPDATE ${table} SET effects = ? WHERE id = ?`).run(JSON.stringify(withCopies(usesOf(r.effects))), r.id);
    }
  })();
}

/**
 * Traps become hazards (backlog X, claude/hazards-design.md): each trap a dormant hazard on its level (a spent "once"
 * trap is dropped), trigger outcomes that set one off now set off its hazard, and `map_traps` is left empty. Runs at
 * start-up and after an import (an older export's traps); nothing to do once the table is empty.
 */
export function trapsToHazards(): void {
  db.transaction(() => {
    const rows = db.prepare<[], Record<string, unknown>>("SELECT * FROM map_traps").all();
    const moved = new Map<number, number>();
    for (const r of rows) {
      const t = { ...r, area: JSON.parse(String(r.area)), springs: String(r.springs).split(",").filter(Boolean), effects: JSON.parse(String(r.effects)), sprung: JSON.parse(String(r.sprung)), seen_by: JSON.parse(String(r.seen_by ?? "[]")) } as unknown as Trap & { level_id: number };
      const h = hazardFromTrap(t, getCondition);
      if (!h) continue;
      const { name, ends, ...spec } = h;
      moved.set(t.id, Number(db.prepare("INSERT INTO hazards (level_id, name, ends, spec) VALUES (?, ?, ?, ?)").run(t.level_id, name, ends, JSON.stringify(spec)).lastInsertRowid));
    }
    for (const tr of db.prepare<[], { id: number; outcomes: string }>("SELECT id, outcomes FROM map_triggers").all()) {
      const outcomes = (JSON.parse(tr.outcomes) as { kind: string; trap?: number }[]).flatMap((o) => (o.kind !== "trap" ? [o] : moved.has(o.trap!) ? [{ kind: "area", area: moved.get(o.trap!), to: "set off" }] : []));
      db.prepare("UPDATE map_triggers SET outcomes = ? WHERE id = ?").run(JSON.stringify(outcomes), tr.id);
    }
    db.prepare("DELETE FROM map_traps").run();
  })();
}

/** Renames fields on every stored modifier (one-time migrations, E2): any object in a `modifiers` list, wherever it sits. */
function renameModifierFields(names: Record<string, string>) {
  const walk = (v: unknown, inModifiers = false): unknown => {
    if (Array.isArray(v)) return v.map((x) => walk(x, inModifiers));
    if (!v || typeof v !== "object") return v;
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [inModifiers && names[k] ? names[k] : k, walk(x, k === "modifiers")]));
  };
  const COLUMNS: [string, string, boolean][] = [["effects", "modifiers", true], ["actions", "conditions", false], ["items", "effects", false], ["creature_kinds", "effects", false],
    ["hazards", "spec", false], ["token_afflictions", "effect", false], ["token_statuses", "status", false], ["encounters", "pending", false], ["encounters", "replay", false], ["encounters", "stories", false]];
  for (const [table, column, isList] of COLUMNS) {
    if (!db.prepare<[string], { n: number }>(`SELECT 1 AS n FROM pragma_table_info('${table}') WHERE name = ?`).get(column)) continue;
    for (const r of db.prepare<[], { id: unknown; v: string | null }>(`SELECT rowid AS id, ${column} AS v FROM ${table} WHERE ${column} IS NOT NULL`).all()) {
      const next = JSON.stringify(walk(JSON.parse(r.v!), isList));
      if (next !== r.v) db.prepare(`UPDATE ${table} SET ${column} = ? WHERE rowid = ?`).run(next, r.id);
    }
  }
}
