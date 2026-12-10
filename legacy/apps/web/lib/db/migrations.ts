// One-time data migrations: older campaigns' data brought up to date. Run at start-up (runMigrations), after the
// tables exist (lib/db/connection.ts). Each either checks for itself whether there's anything to do, or runs once only
// (`once`, recorded in migrations_done).
import { db, rebuildTable } from "@/lib/db/connection";
import { rollDice } from "@/lib/dice";
import { ensureCharacterSheets, OWN_FIELDS, ownValues, type OwnField } from "@/lib/db/runCharacters";

import { usesOf, withCopies, type EffectUse } from "@/lib/db/effects";
import { effectToApply, settleEffects } from "@/lib/db/effectCatalog";
import "@/lib/scriptLibrary"; // its table, which versions copy
import "@/lib/story"; // its tables too
import "@/lib/improvise"; // its table and run_id column (P5b-7d-4 fills it in): production's database had the table without it
import { backfillCampaignVersions, backfillVersions, campaignPin, latestCampaignVersion, latestWorldVersion, publishCampaign, publishWorld } from "@/lib/db/versions";
import { PLAY_RUN } from "@/lib/db/runState";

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
  // Once (E1, 2026-11-30): effects stored as JSON (copies on actions, items, creatures; hazards' and statuses'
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
    const COLUMNS: [string, string][] = [["actions", "effects"], ["items", "effects"], ["creatures", "effects"], ["hazards", "spec"],
      ["run_effect_instances", "effect"], ["run_token_statuses", "status"], ["run_encounters", "pending"], ["run_encounters", "replay"], ["run_encounters", "stories"]];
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
    const COLUMNS: [string, string][] = [["actions", "effects"], ["actions", "statuses"], ["items", "effects"], ["creatures", "effects"], ["hazards", "spec"],
      ["run_effect_instances", "effect"], ["run_token_statuses", "status"], ["run_encounters", "pending"], ["run_encounters", "replay"], ["run_encounters", "stories"]];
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
    const COLUMNS: [string, string][] = [["actions", "effects"], ["items", "effects"], ["creatures", "effects"], ["hazards", "spec"],
      ["run_effect_instances", "effect"], ["run_token_statuses", "status"], ["run_encounters", "pending"], ["run_encounters", "replay"], ["run_encounters", "stories"]];
    for (const [table, column] of COLUMNS) {
      if (!db.prepare<[string], { n: number }>(`SELECT 1 AS n FROM pragma_table_info('${table}') WHERE name = ?`).get(column)) continue;
      for (const r of db.prepare<[], { id: unknown; v: string | null }>(`SELECT rowid AS id, ${column} AS v FROM ${table} WHERE ${column} IS NOT NULL`).all()) {
        const next = JSON.stringify(walk(JSON.parse(r.v!)));
        if (next !== r.v) db.prepare(`UPDATE ${table} SET ${column} = ? WHERE rowid = ?`).run(next, r.id);
      }
    }
  });

  // Once (E4b, 2026-12-01): what a stored trigger or aura puts on someone, in the domain's words (effect, effectOn).
  once("modifiers give an effect, not a condition (E4b)", () => renameModifierFields({ condition: "effect", conditionOn: "effectOn" }));

  // Once (E4c, 2026-12-01): the effects a hazard (or lasting area) and a status put on someone are `effects`, not
  // `conditions`: a hazard's spec and a status as stored; in a round in progress, any list of effects so named.
  once("hazards and statuses list effects (E4c)", () => {
    const top = (v: unknown) => { const o = v as Record<string, unknown>; if (!o || typeof o !== "object" || Array.isArray(o) || !("conditions" in o)) return v; const { conditions, ...rest } = o; return { ...rest, effects: conditions }; };
    const anyDepth = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(anyDepth);
      if (!v || typeof v !== "object") return v;
      return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => {
        const effects = k === "conditions" && Array.isArray(x) && x.length > 0 && x.every((e) => e && typeof e === "object" && "modifiers" in e);
        return [effects ? "effects" : k, anyDepth(x)];
      }));
    };
    const COLUMNS: [string, string, (v: unknown) => unknown][] = [["hazards", "spec", top], ["run_token_statuses", "status", top],
      ["run_encounters", "pending", anyDepth], ["run_encounters", "replay", anyDepth], ["run_encounters", "stories", anyDepth]];
    for (const [table, column, rewrite] of COLUMNS) {
      if (!db.prepare<[string], { n: number }>(`SELECT 1 AS n FROM pragma_table_info('${table}') WHERE name = ?`).get(column)) continue;
      for (const r of db.prepare<[], { id: unknown; v: string | null }>(`SELECT rowid AS id, ${column} AS v FROM ${table} WHERE ${column} IS NOT NULL`).all()) {
        const next = JSON.stringify(rewrite(JSON.parse(r.v!)));
        if (next !== r.v) db.prepare(`UPDATE ${table} SET ${column} = ? WHERE rowid = ?`).run(next, r.id);
      }
    }
  });
  // Once (E4d-3, 2026-12-01): a save requested against an effect as it lands is an `effectSave` request.
  once("effect save requests (E4d-3)", () => {
    db.prepare("UPDATE run_roll_requests SET action = replace(action, '\"kind\":\"conditionSave\"', '\"kind\":\"effectSave\"') WHERE instr(action, '\"kind\":\"conditionSave\"') > 0").run();
  });
  // Once (E4e, 2026-12-01): a save waiting on a player's roll names the effect it's against `effectName` (was `condition`).
  once("waiting saves name their effect (E4e)", () => {
    const walk = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(walk);
      if (!v || typeof v !== "object") return v;
      const o = v as Record<string, unknown>, save = typeof o.condition === "string" && "key" in o && "attr" in o && "dc" in o && "tokenId" in o;
      return Object.fromEntries(Object.entries(o).map(([k, x]) => [save && k === "condition" ? "effectName" : k, walk(x)]));
    };
    for (const column of ["pending", "replay"]) {
      if (!db.prepare<[string], { n: number }>("SELECT 1 AS n FROM pragma_table_info('run_encounters') WHERE name = ?").get(column)) continue;
      for (const r of db.prepare<[], { id: unknown; v: string | null }>(`SELECT rowid AS id, ${column} AS v FROM run_encounters WHERE ${column} IS NOT NULL`).all()) {
        const next = JSON.stringify(walk(JSON.parse(r.v!)));
        if (next !== r.v) db.prepare(`UPDATE run_encounters SET ${column} = ? WHERE rowid = ?`).run(next, r.id);
      }
    }
  });
  // Once (E4e-2, 2026-12-01): in stored round stories, an effect put on someone is an `effectLands` event (was `afflicted`).
  once("effects land in round stories (E4e-2)", () => {
    const walk = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(walk);
      if (!v || typeof v !== "object") return v;
      const o = Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, walk(x)]));
      return o.k === "afflicted" ? { ...o, k: "effectLands" } : o;
    };
    for (const column of ["stories", "replay", "pending"]) {
      if (!db.prepare<[string], { n: number }>("SELECT 1 AS n FROM pragma_table_info('run_encounters') WHERE name = ?").get(column)) continue;
      for (const r of db.prepare<[], { id: unknown; v: string | null }>(`SELECT rowid AS id, ${column} AS v FROM run_encounters WHERE ${column} IS NOT NULL`).all()) {
        const next = JSON.stringify(walk(JSON.parse(r.v!)));
        if (next !== r.v) db.prepare(`UPDATE run_encounters SET ${column} = ? WHERE rowid = ?`).run(next, r.id);
      }
    }
  });
  // Once (E4f, 2026-12-01): the words scripts put on characters are `tags` (were `conditions`), in each game night's start snapshot.
  once("character tags in game nights' snapshots (E4f)", () => {
    for (const r of db.prepare<[], { id: number; v: string }>("SELECT id, start_state AS v FROM game_sessions WHERE start_state IS NOT NULL AND instr(start_state, '\"conditions\"') > 0").all()) {
      const snap = JSON.parse(r.v) as { characters?: Record<string, unknown>[] };
      snap.characters = (snap.characters ?? []).map(({ conditions, ...c }) => ({ ...c, tags: conditions ?? [] }));
      db.prepare("UPDATE game_sessions SET start_state = ? WHERE id = ?").run(JSON.stringify(snap), r.id);
    }
  });
  // Once (V2, 2026-12-01): an outcome that turns a placed VFX on or off (a map trigger's, a hazard's, an improvisation's)
  // is `{ kind: "vfx", vfx, on }` (was `effect`). Only that shape is touched: a game effect's outcome has `on` "self" / "target".
  once("VFX outcomes (V2)", () => {
    const walk = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(walk);
      if (!v || typeof v !== "object") return v;
      const o = Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, walk(x)]));
      if (o.kind !== "effect" || typeof o.on !== "boolean" || typeof o.effect !== "number") return o;
      const { effect, ...rest } = o;
      return { ...rest, kind: "vfx", vfx: effect };
    };
    for (const { name: table } of db.prepare<[], { name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'").all())
      for (const { name: column } of db.prepare<[], { name: string }>(`SELECT name FROM pragma_table_info('${table}')`).all())
        for (const r of db.prepare<[], { id: unknown; v: string }>(`SELECT rowid AS id, "${column}" AS v FROM "${table}" WHERE typeof("${column}") = 'text' AND instr("${column}", '"kind":"effect"') > 0`).all()) {
          let next: string;
          try { next = JSON.stringify(walk(JSON.parse(r.v))); } catch { continue; }
          if (next !== r.v) db.prepare(`UPDATE "${table}" SET "${column}" = ? WHERE rowid = ?`).run(next, r.id);
        }
  });
  // The map's Effects layer is the VFX layer (Wording, B3): levels that hid it keep it hidden.
  once("VFX layer (B3)", () => db.prepare("UPDATE level_hidden_layers SET layer = 'vfx' WHERE layer = 'effects'").run());
  // An effect's duration says exactly how long it lasts (E6-2b): "rounds" with its rounds → { n, unit: "rounds" };
  // "equipped" and "always" → "permanent" (when it's active is the grant's: an item while equipped, a creature innately).
  // The catalog's columns, then every stored copy (actions', items', creatures', hazards', effects on tokens).
  once("effect durations (E6-2b)", () => {
    const OLD = new Set(["rounds", "equipped", "always"]);
    const asDuration = (kind: unknown, rounds: unknown) => ((kind ?? "rounds") === "rounds" ? { n: Math.max(1, Number(rounds) || 1), unit: "rounds" } : "permanent");
    if (db.prepare<[], { n: number }>("SELECT count(*) AS n FROM pragma_table_info('effects') WHERE name = 'rounds'").get()!.n) {
      for (const r of db.prepare<[], { id: number; duration: string; rounds: number }>("SELECT id, duration, rounds FROM effects").all())
        if (OLD.has(r.duration)) db.prepare("UPDATE effects SET duration = ? WHERE id = ?").run(JSON.stringify(asDuration(r.duration, r.rounds)), r.id);
      db.exec("ALTER TABLE effects DROP COLUMN rounds");
    }
    const walk = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(walk);
      if (!v || typeof v !== "object") return v;
      const o = Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, walk(x)]));
      const isEffect = Array.isArray(o.modifiers) && (OLD.has(o.duration as string) || (o.duration === undefined && typeof o.rounds === "number"));
      if (!isEffect) return o;
      const { rounds, ...rest } = o;
      return { ...rest, duration: asDuration(o.duration, rounds) };
    };
    for (const { name: table } of db.prepare<[], { name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'").all())
      for (const { name: column } of db.prepare<[], { name: string }>(`SELECT name FROM pragma_table_info('${table}')`).all())
        for (const r of db.prepare<[], { id: unknown; v: string }>(`SELECT rowid AS id, "${column}" AS v FROM "${table}" WHERE typeof("${column}") = 'text' AND (instr("${column}", '"duration"') > 0 OR instr("${column}", '"rounds"') > 0)`).all()) {
          let next: string;
          try { next = JSON.stringify(walk(JSON.parse(r.v))); } catch { continue; }
          if (next !== r.v) db.prepare(`UPDATE "${table}" SET "${column}" = ? WHERE rowid = ?`).run(next, r.id);
        }
  });
  // An item's effects say what happens when it's unequipped (E6-4): "ends" written onto every one (today's behaviour).
  once("item grants say when they end (E6-4b)", () => {
    for (const r of db.prepare<[], { id: number; effects: string }>("SELECT id, effects FROM items").all()) {
      const uses = usesOf(r.effects).map((u) => ({ ...u, whenEnds: u.whenEnds ?? "ends" }));
      db.prepare("UPDATE items SET effects = ? WHERE id = ?").run(JSON.stringify(uses), r.id);
    }
  });
  // An aura rule says what happens to its effect as they leave (E6-4): "ends" written onto every one (today's
  // behaviour), in the catalog's rules and every stored copy.
  once("aura rules say when they end (E6-4c)", () => {
    const walk = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(walk);
      if (!v || typeof v !== "object") return v;
      const o = Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, walk(x)]));
      return o.kind === "aura" && o.whenEnds === undefined ? { ...o, whenEnds: "ends" } : o;
    };
    for (const { name: table } of db.prepare<[], { name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'").all())
      for (const { name: column } of db.prepare<[], { name: string }>(`SELECT name FROM pragma_table_info('${table}')`).all())
        for (const r of db.prepare<[], { id: unknown; v: string }>(`SELECT rowid AS id, "${column}" AS v FROM "${table}" WHERE typeof("${column}") = 'text' AND instr("${column}", '"aura"') > 0`).all()) {
          let next: string;
          try { next = JSON.stringify(walk(JSON.parse(r.v))); } catch { continue; }
          if (next !== r.v) db.prepare(`UPDATE "${table}" SET "${column}" = ? WHERE rowid = ?`).run(next, r.id);
        }
  });
  // A hazard's (and every lasting area's) effects say what they do once someone leaves it (E6-4): "ends" written onto
  // every stored one (today's behaviour).
  once("hazards say when their effects end (E6-4d)", () => {
    for (const r of db.prepare<[], { id: number; spec: string }>("SELECT id, spec FROM hazards").all()) {
      const spec = JSON.parse(r.spec) as Record<string, unknown>;
      if (spec.effectsWhenEnds === undefined) db.prepare("UPDATE hazards SET spec = ? WHERE id = ?").run(JSON.stringify({ ...spec, effectsWhenEnds: "ends" }), r.id);
    }
  });






  // Last, once every table exists: the built-in effects are seeded.
  settleEffects();
  // Effects copied into each use (backlog W): every action, item and creature gets its own copy of the catalog effects
  // it has, as they are now, so later catalog edits don't reach it. Once; after an import, uses without one get one too.
  once("effect-copies", effectCopies);
  // A trigger's (or an improvisation's) hazard outcome says activate / deactivate (M-D1b; Loren, 2026-12-02): it was
  // `{ kind: "area", area, to }`, on and set off now one (activate). Only that shape is touched.
  // A hazard's settings say activated by / by a trigger, deactivated, activated on (M-E2b; the domain's words): they
  // were setOffBy, byTrigger, off, sprung.
  // One save against a hazard (P2-HS): { kind: "hazardSave", hazardId, when } (activated / enter / inside / leave); it
  // was areaSave (areaId, leaving, staying) for a hazard catching someone, and hazardSave for a dormant one activating.
  once("hazard saves (P2-HS)", () => {
    for (const r of db.prepare<[], { id: number; action: string }>("SELECT id, action FROM run_roll_requests").all()) {
      const a = JSON.parse(r.action) as Record<string, unknown>;
      let next: Record<string, unknown> | null = null;
      if (a.kind === "areaSave") { const { areaId, leaving, staying, ...rest } = a; next = { ...rest, kind: "hazardSave", hazardId: areaId, when: leaving ? "leave" : staying ? "inside" : "enter" }; }
      else if (a.kind === "hazardSave" && a.when === undefined) next = { ...a, when: "activated" };
      if (next) db.prepare("UPDATE run_roll_requests SET action = ? WHERE id = ?").run(JSON.stringify(next), r.id);
    }
  });
  once("hazard names (E2b)", () => {
    const names: Record<string, string> = { setOffBy: "activatedBy", byTrigger: "activatedByTrigger", off: "deactivated", sprung: "activatedOn" };
    for (const r of db.prepare<[], { id: number; spec: string }>("SELECT id, spec FROM hazards").all()) {
      const spec = JSON.parse(r.spec) as Record<string, unknown>;
      const next = JSON.stringify(Object.fromEntries(Object.entries(spec).map(([k, v]) => [names[k] ?? k, v])));
      if (next !== r.spec) db.prepare("UPDATE hazards SET spec = ? WHERE id = ?").run(next, r.id);
    }
  });
  once("hazard outcomes (D1b)", () => {
    const walk = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(walk);
      if (!v || typeof v !== "object") return v;
      const o = Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, walk(x)]));
      if (o.kind !== "area" || typeof o.area !== "number" || !["on", "off", "set off"].includes(String(o.to))) return o;
      const { area, to, ...rest } = o;
      return { ...rest, kind: "hazard", hazard: area, to: to === "off" ? "deactivate" : "activate" };
    };
    for (const { name: table } of db.prepare<[], { name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'").all())
      for (const { name: column } of db.prepare<[], { name: string }>(`SELECT name FROM pragma_table_info('${table}')`).all())
        for (const r of db.prepare<[], { id: unknown; v: string }>(`SELECT rowid AS id, "${column}" AS v FROM "${table}" WHERE typeof("${column}") = 'text' AND instr("${column}", '"kind":"area"') > 0`).all()) {
          let next: string;
          try { next = JSON.stringify(walk(JSON.parse(r.v))); } catch { continue; }
          if (next !== r.v) db.prepare(`UPDATE "${table}" SET "${column}" = ? WHERE rowid = ?`).run(next, r.id);
        }
  });
  // Once (P5b-7a, 2026-12-05): a world is published in versions and a campaign is built on one. Today's World 1, if it
  // has anything, becomes its version 1, and Campaign 1 is built on it (an empty database, like a test's, stays unpinned
  // and reads the working state).
  once("World 1's first version (P5b-7a)", () => {
    const has = db.prepare("SELECT 1 FROM items WHERE world_id = 1 UNION ALL SELECT 1 FROM creatures WHERE world_id = 1 LIMIT 1").get();
    if (!has || latestWorldVersion(1) !== undefined) return;
    const v = publishWorld(1);
    db.prepare("UPDATE campaigns SET world_version = ? WHERE world_id = 1 AND world_version IS NULL").run(v);
  });
  // Once (P5b-7a-2): professions and ranks are versioned now; versions published before get them as they are.
  once("professions and ranks in published versions (P5b-7a-2)", () =>
    backfillVersions(["professions", "ranks", "rank_advancements", "rank_modifiers", "rank_items", "actions"]));
  // Once (P5b-7b-1): maps are versioned now; versions published before get them as they are (hazards placed on the map
  // only, not play's), so what Campaign 1 and play are built on keeps its maps.
  once("maps in published versions (P5b-7b-1)", () =>
    backfillVersions(["locations", "map_levels", "map_structures", "map_tiles", "light_sources", "ambient_sounds", "ambient_clips", "positional_sounds",
      "map_notes", "map_controls", "map_secrets", "map_triggers", "map_vfx", "hazards"]));
  // Once (P5b-7c): a run plays a published version of its campaign. Campaign 1, built on a world version, becomes its
  // version 1 (its own entries and maps as they are), and Run 1 plays it; an unpinned campaign (a test's) stays as it was.
  once("Campaign 1's first version (P5b-7c)", () => {
    if (campaignPin(1) === undefined || latestCampaignVersion(1) !== undefined) return;
    const v = publishCampaign(1);
    db.prepare("UPDATE runs SET campaign_version = ? WHERE campaign_id = 1 AND campaign_version IS NULL").run(v);
  });
  // Once (P5b-7d-2a): a character is in one run at a time (its sheet and containers travel with it); journal entries
  // name the run they were written in, objective assignments their run. Today's are Run 1's.
  once("characters and their journals are a run's (P5b-7d-2a)", () => {
    for (const t of ["run_characters", "run_journal_entries", "run_objective_characters"]) db.exec(`UPDATE ${t} SET run_id = 1 WHERE run_id IS NULL`);
  });
  // Once (P5b-7d-2b-1): a character is a unique instance of a creature (docs/work-areas.md, "Characters"). Each keeps as
  // its own values only what differs from its template; what only a template gives (type, hit dice, movement) is the
  // template's now (Loren: Human sets the baselines). Run 1's GM characters (no player) become Campaign 1's, with the
  // same ids, and their Run 1 rows that run's copies. Health rolled from other hit dice is rolled again on 1d10, keeping
  // the damage taken, except Mother's (Loren is remaking her from another template).
  once("characters are instances of creatures; the GM's are the campaign's (P5b-7d-2b-1)", () => {
    if (db.prepare<[], { name: string }>("PRAGMA table_info(run_characters)").all().some((c) => c.name === "name")) instancesFromCopies();
    const fk = (db.pragma("foreign_key_list(discoveries)") as { from: string; table: string }[]).find((f) => f.from === "found_with_character_id");
    if (fk && fk.table !== "campaign_characters") {
      const sql = db.prepare<[], { sql: string }>("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'discoveries'").get()!.sql;
      rebuildTable("discoveries", sql.replace(/CREATE TABLE "?discoveries"?/, "CREATE TABLE discoveries_new")
        .replace(/found_with_character_id INTEGER REFERENCES "?\w+"?\(id\)/, "found_with_character_id INTEGER REFERENCES campaign_characters(id)"));
    }
    backfillCampaignVersions(["campaign_characters"]);
    ensureCharacterSheets();
  });
  // Once (P5b-7d-2b-2): a player's character is theirs (player_characters), and in a run it has a row there. Each player's
  // character in a run (one with a player that isn't one of the campaign's) becomes theirs, with its own values; its run
  // row keeps its state. Container stacks name their run. One in the Tavern (no run) is folded into theirs entirely.
  once("players' characters are theirs (P5b-7d-2b-2)", () => {
    db.exec("UPDATE run_container_items SET run_id = (SELECT run_id FROM run_characters WHERE id = character_id) WHERE run_id IS NULL");
    const rows = db.prepare<[], { id: number; run: number | null; player: number; creature: number; own: string; hp: number | null; max: number | null; temp: number | null }>(
      `SELECT id, run_id AS run, player_id AS player, creature_id AS creature, own, hp, hp_max AS max, hp_temp AS temp FROM run_characters
       WHERE player_id IS NOT NULL AND campaign_character_id IS NULL AND player_character_id IS NULL`).all();
    db.transaction(() => {
      for (const r of rows) {
        const pc = Number(db.prepare("INSERT INTO player_characters (user_id, creature_id, own, hp, hp_max, hp_temp) VALUES (?, ?, ?, ?, ?, ?)")
          .run(r.player, r.creature, r.own, r.hp, r.max, r.temp).lastInsertRowid);
        if (r.run !== null) { db.prepare("UPDATE run_characters SET player_character_id = ?, own = '{}' WHERE id = ?").run(pc, r.id); continue; }
        if (db.prepare("SELECT 1 FROM run_journal_entries WHERE character_id = ?").get(r.id)) throw new Error("A character in the Tavern has a journal: not expected yet");
        db.prepare("INSERT INTO player_container_items (player_character_id, container_id, item_id, qty) SELECT ?, container_id, item_id, qty FROM run_container_items WHERE character_id = ?").run(pc, r.id);
        db.prepare("DELETE FROM run_container_items WHERE character_id = ?").run(r.id);
        db.prepare("DELETE FROM run_characters WHERE id = ?").run(r.id);
      }
    })();
  });
  // Once (P5b-7d-3a): tokens are a run's; where the GM placed creatures and the campaign's characters is how runs start
  // (Loren, 2026-12-08: today's positions). Every token becomes Run 1's (ids unchanged); a creature's also becomes a
  // placement on its world's map, one of Campaign 1's characters' a placement of Campaign 1's. Existing versions get them.
  once("tokens are a run's; placements are where runs start (P5b-7d-3a)", () => {
    db.transaction(() => {
      db.exec("UPDATE run_tokens SET run_id = 1 WHERE run_id IS NULL");
      const tokens = db.prepare<[], { id: number; level: number; creature: number | null; def: number | null; col: number; row: number; allegiance: string | null; world: number | null; kc: number | null }>(
        `SELECT t.id, t.level_id AS level, t.creature_id AS creature, rc.campaign_character_id AS def, t.col, t.row, t.allegiance,
           (SELECT l.world_id FROM map_levels m JOIN locations l ON l.id = m.location_id WHERE m.id = t.level_id) AS world,
           (SELECT campaign_id FROM creatures WHERE id = t.creature_id) AS kc
         FROM run_tokens t LEFT JOIN run_characters rc ON rc.id = t.character_id WHERE t.run_id = 1 AND t.placement_id IS NULL`).all();
      const place = db.prepare("INSERT INTO map_placements (level_id, creature_id, campaign_character_id, col, row, allegiance, world_id, campaign_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
      for (const t of tokens) {
        if (t.world === null || (t.creature === null && t.def === null)) continue; // a player's character's: the run's alone
        const p = t.creature !== null ? place.run(t.level, t.creature, null, t.col, t.row, t.allegiance, t.world, t.kc) /* a campaign creature: the campaign's */ : place.run(t.level, null, t.def, t.col, t.row, t.allegiance, t.world, 1);
        db.prepare("UPDATE run_tokens SET placement_id = ? WHERE id = ?").run(Number(p.lastInsertRowid), t.id);
      }
    })();
    backfillVersions(["map_placements"]);
    backfillCampaignVersions(["map_placements"]);
  });
  // Once (P5b-7d-3b): the table's other state is a run's, each row naming its run (today's: their token's or character's
  // run, else Run 1). Exposure and the GM's view become a run's; the party start part of its world's maps (in each of
  // the world's versions too); map_traps (emptied into hazards long ago) goes.
  once("the table's state is a run's (P5b-7d-3b)", () => {
    const has = (t: string) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t);
    db.transaction(() => {
      for (const t of ["run_token_follows", "run_token_hidden", "run_token_statuses", "run_token_walks", "run_link_prompts"])
        db.exec(`UPDATE ${t} SET run_id = (SELECT run_id FROM run_tokens WHERE id = ${t}.token_id) WHERE run_id IS NULL`);
      db.exec("UPDATE run_sightings SET run_id = (SELECT run_id FROM run_characters WHERE id = character_id) WHERE run_id IS NULL");
      db.exec(`UPDATE run_strain SET run_id = CASE WHEN owner LIKE 'c:%' THEN (SELECT run_id FROM run_characters WHERE id = CAST(substr(owner, 3) AS INTEGER))
        ELSE (SELECT run_id FROM run_tokens WHERE id = CAST(substr(owner, 3) AS INTEGER)) END WHERE run_id IS NULL`);
      for (const t of ["run_token_follows", "run_token_hidden", "run_token_statuses", "run_token_walks", "run_link_prompts", "run_sightings", "run_strain", "run_pings", "run_map_fx"])
        db.exec(`UPDATE ${t} SET run_id = 1 WHERE run_id IS NULL`); // their token or character is gone: Run 1's, the only run there was
      // run_level_exposure is no longer made at start-up (P5b-7d-4 moved its harm onto tokens and drops it below), so a
      // database from before 7d-3b needs it here first (G1, 2026-12-10).
      if (has("level_exposure")) db.exec(`CREATE TABLE IF NOT EXISTS run_level_exposure (run_id INTEGER NOT NULL REFERENCES runs(id),
        level_id INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (run_id, level_id))`);
      if (has("level_exposure")) db.exec("INSERT OR IGNORE INTO run_level_exposure (run_id, level_id, data) SELECT 1, level_id, data FROM level_exposure; DROP TABLE level_exposure");
      if (has("gm_view")) db.exec("INSERT OR IGNORE INTO run_gm_view (run_id, level_id) SELECT 1, level_id FROM gm_view; DROP TABLE gm_view");
      if (has("party_start")) db.exec(`INSERT OR IGNORE INTO world_party_start (world_id, level_id, x, y, w, h)
        SELECT l.world_id, p.level_id, p.x, p.y, p.w, p.h FROM party_start p JOIN map_levels m ON m.id = p.level_id JOIN locations l ON l.id = m.location_id; DROP TABLE party_start`);
      if (has("map_traps")) db.exec("DROP TABLE map_traps");
    })();
    backfillVersions(["world_party_start"]);
  });
  // Once (P5b-7d-4): encounters have their own id and their run; round plans, the plan clock, aura passes, effects on
  // tokens, assists and improvisations name their token's run, roll requests their character's (else Run 1: the only
  // run there was). Lingering harm moves from its level onto each token it's hurting.
  once("encounters and rounds are a run's; harm is on its token (P5b-7d-4)", () => {
    const has = (t: string) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t);
    db.transaction(() => {
      if (has("encounters")) db.exec(`INSERT OR IGNORE INTO run_encounters (run_id, level_id, round, turn, turn_order, replay, last_log, waiting, pending, stories)
        SELECT 1, level_id, round, turn, turn_order, replay, last_log, waiting, pending, stories FROM encounters; DROP TABLE encounters`);
      // run_plan_clock is otherwise made when the play page's planClock module loads, after this has run (G1, 2026-12-10).
      if (has("plan_clock")) db.exec(`CREATE TABLE IF NOT EXISTS run_plan_clock (run_id INTEGER NOT NULL REFERENCES runs(id),
        level_id INTEGER NOT NULL, token_id INTEGER NOT NULL, started INTEGER NOT NULL, PRIMARY KEY (run_id, level_id))`);
      if (has("plan_clock")) db.exec("INSERT OR IGNORE INTO run_plan_clock (run_id, level_id, token_id, started) SELECT 1, level_id, token_id, started FROM plan_clock; DROP TABLE plan_clock");
      for (const t of ["run_round_plans", "run_aura_passes", "run_effect_instances", "run_assists", "run_improvisations"].filter(has)) // (improvisations: made by lib/improvise.ts, when loaded)
        db.exec(`UPDATE ${t} SET run_id = COALESCE((SELECT run_id FROM run_tokens WHERE id = ${t}.token_id), 1) WHERE run_id IS NULL`);
      db.exec("UPDATE run_roll_requests SET run_id = COALESCE((SELECT run_id FROM run_characters WHERE id = character_id), 1) WHERE run_id IS NULL");
      if (has("run_level_exposure")) {
        const put = db.prepare("INSERT OR REPLACE INTO run_token_exposures (run_id, token_id, data) VALUES (?, ?, ?)");
        for (const r of db.prepare<[], { run: number; data: string }>("SELECT run_id AS run, data FROM run_level_exposure").all())
          for (const [token, list] of JSON.parse(r.data) as [number, unknown[]][]) if (list.length) put.run(r.run, token, JSON.stringify(list));
        db.exec("DROP TABLE run_level_exposure");
      }
    })();
  });
  // Once (P5b-7d-1): the clock and sessions are a run's. Today's (the calendar, sessions with their events, members and
  // presence, script triggers) become Run 1's; timers and game variables are keyed by name within their run (rebuilt).
  once("the clock and sessions are a run's (P5b-7d-1)", () => {
    for (const t of ["game_sessions", "session_events", "session_members", "session_presence", "script_triggers"]) db.exec(`UPDATE ${t} SET run_id = 1 WHERE run_id IS NULL`);
    db.exec(`CREATE TABLE calendar_by_run (run_id INTEGER PRIMARY KEY REFERENCES runs(id), now REAL NOT NULL DEFAULT 0);
      INSERT INTO calendar_by_run (run_id, now) SELECT 1, now FROM calendar WHERE id = 1;
      DROP TABLE calendar; ALTER TABLE calendar_by_run RENAME TO calendar;
      CREATE TABLE timers_by_run (run_id INTEGER NOT NULL REFERENCES runs(id), name TEXT NOT NULL, started REAL NOT NULL, duration REAL, PRIMARY KEY (run_id, name));
      INSERT INTO timers_by_run (run_id, name, started, duration) SELECT 1, name, started, duration FROM timers;
      DROP TABLE timers; ALTER TABLE timers_by_run RENAME TO timers;
      CREATE TABLE game_vars_by_run (run_id INTEGER NOT NULL REFERENCES runs(id), key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (run_id, key));
      INSERT INTO game_vars_by_run (run_id, key, value) SELECT 1, key, value FROM game_vars;
      DROP TABLE game_vars; ALTER TABLE game_vars_by_run RENAME TO game_vars;`);
  });
  // Once (P5b-7c-2): a campaign's story is versioned, and found, status and revealed are a run's. Run 1 keeps what play
  // made of them (a copy of today's values); versions Campaign 1 published before get today's story.
  once("Run 1's story state, and story in campaign versions (P5b-7c-2)", () => {
    db.exec(`INSERT OR IGNORE INTO run_discoveries (run_id, discovery_id, found) SELECT ${PLAY_RUN}, id, found FROM discoveries;
      INSERT OR IGNORE INTO run_objectives (run_id, objective_id, status, revealed, details_revealed) SELECT ${PLAY_RUN}, id, status, revealed, details_revealed FROM objectives;`);
    backfillCampaignVersions(["discoveries", "objectives", "discovery_links"]);
  });
  // Once (P5b-7b-2): a map's doors, lights, effects, secrets and triggers keep how a run starts; play's state is the
  // run's. Run 1 keeps what play has made of them so far (a copy of today's values); every hazard so far is the map's.
  once("Run 1's map state (P5b-7b-2)", () => {
    db.exec(`INSERT OR IGNORE INTO run_structures (run_id, structure_id, open, locked) SELECT ${PLAY_RUN}, id, open, locked FROM map_structures WHERE kind IN ('door', 'window');
      INSERT OR IGNORE INTO run_switches (run_id, kind, thing_id, enabled, intensity) SELECT ${PLAY_RUN}, 'light', id, enabled, NULL FROM light_sources;
      INSERT OR IGNORE INTO run_switches (run_id, kind, thing_id, enabled, intensity) SELECT ${PLAY_RUN}, 'vfx', id, enabled, intensity FROM map_vfx;
      INSERT OR IGNORE INTO run_secrets (run_id, secret_id, revealed) SELECT ${PLAY_RUN}, id, revealed FROM map_secrets;
      INSERT OR IGNORE INTO run_triggers (run_id, trigger_id, sprung, found) SELECT ${PLAY_RUN}, id, sprung, found FROM map_triggers;`);
  });
}

/** Every action's, item's and creature's effects without a copy get one (the catalog effect as it is now). */
export function effectCopies(): void {
  db.transaction(() => {
    for (const a of db.prepare<[], { id: number; effects: string }>("SELECT id, effects FROM actions WHERE effects != '[]'").all()) {
      db.prepare("UPDATE actions SET effects = ? WHERE id = ?").run(JSON.stringify(withCopies(JSON.parse(a.effects) as EffectUse[])), a.id);
    }
    for (const table of ["items", "creatures"]) for (const r of db.prepare<[], { id: number; effects: string }>(`SELECT id, effects FROM ${table} WHERE effects != '[]'`).all()) {
      db.prepare(`UPDATE ${table} SET effects = ? WHERE id = ?`).run(JSON.stringify(withCopies(usesOf(r.effects))), r.id);
    }
  })();
}


/** Renames fields on every stored modifier (one-time migrations, E2): any object in a `modifiers` list, wherever it sits. */
function renameModifierFields(names: Record<string, string>) {
  const walk = (v: unknown, inModifiers = false): unknown => {
    if (Array.isArray(v)) return v.map((x) => walk(x, inModifiers));
    if (!v || typeof v !== "object") return v;
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [inModifiers && names[k] ? names[k] : k, walk(x, k === "modifiers")]));
  };
  const COLUMNS: [string, string, boolean][] = [["effects", "modifiers", true], ["actions", "effects", false], ["items", "effects", false], ["creatures", "effects", false],
    ["hazards", "spec", false], ["run_effect_instances", "effect", false], ["run_token_statuses", "status", false], ["run_encounters", "pending", false], ["run_encounters", "replay", false], ["run_encounters", "stories", false]];
  for (const [table, column, isList] of COLUMNS) {
    if (!db.prepare<[string], { n: number }>(`SELECT 1 AS n FROM pragma_table_info('${table}') WHERE name = ?`).get(column)) continue;
    for (const r of db.prepare<[], { id: unknown; v: string | null }>(`SELECT rowid AS id, ${column} AS v FROM ${table} WHERE ${column} IS NOT NULL`).all()) {
      const next = JSON.stringify(walk(JSON.parse(r.v!), isList));
      if (next !== r.v) db.prepare(`UPDATE ${table} SET ${column} = ? WHERE rowid = ?`).run(next, r.id);
    }
  }
}

type CopyRow = Record<OwnField, unknown> & { id: number; run_id: number | null; started_from: number | null; player_id: number | null; in_party: number;
  hp: number | null; hp_max: number | null; hp_temp: number | null; health: string };
/** P5b-7d-2b-1: run_characters from full copies of the sheet to instances of their template (see the migration above). */
function instancesFromCopies(): void {
  rebuildTable("run_characters", `CREATE TABLE run_characters_new (
    id INTEGER PRIMARY KEY, run_id INTEGER REFERENCES runs(id), creature_id INTEGER NOT NULL REFERENCES creatures(id), campaign_character_id INTEGER,
    player_id INTEGER REFERENCES users(id), in_party INTEGER NOT NULL DEFAULT 0, hp INTEGER, hp_max INTEGER, hp_temp INTEGER,
    own TEXT NOT NULL DEFAULT '{}', player_character_id INTEGER REFERENCES player_characters(id), departed INTEGER NOT NULL DEFAULT 0,
    UNIQUE (run_id, campaign_character_id))`, () => {
    const template = db.prepare<[number], Record<string, unknown>>("SELECT name, description, image, token_overhead, token_side, height, attributes, equipment FROM creatures WHERE id = ?");
    const insert = db.prepare("INSERT INTO run_characters_new (id, run_id, creature_id, campaign_character_id, player_id, in_party, hp, hp_max, hp_temp, own) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    const define = db.prepare("INSERT INTO campaign_characters (id, campaign_id, creature_id, own) VALUES (?, 1, ?, ?)");
    for (const r of db.prepare<[], CopyRow>("SELECT * FROM run_characters").all()) {
      if (r.started_from === null) throw new Error(`${String(r.name)} isn't based on a creature`);
      const sheet = Object.fromEntries((Object.keys(OWN_FIELDS) as OwnField[]).map((f) => [f, r[f]]));
      const own = ownValues(sheet, { tags: "[]", rank_id: null, ...template.get(r.started_from) });
      const { hp, max } = r.health === "1d10" || (r.id === 7 && r.name === '"Mother"') ? { hp: r.hp, max: r.hp_max } : rerolled(r.hp, r.hp_max);
      const gm = r.run_id === 1 && r.player_id === null;
      if (gm) define.run(r.id, r.started_from, JSON.stringify(own));
      insert.run(r.id, r.run_id, r.started_from, gm ? r.id : null, r.player_id, r.in_party, hp, max, r.hp_temp, gm ? "{}" : JSON.stringify(own));
    }
  });
}

/** Health rolled again on 1d10, keeping the damage taken (one still standing stays standing). Not rolled yet: as it is. */
export function rerolled(hp: number | null, max: number | null): { hp: number | null; max: number | null } {
  if (max === null) return { hp, max };
  const rolled = rollDice("1d10"), taken = max - (hp ?? max);
  return { hp: hp !== null && hp > 0 ? Math.max(1, rolled - taken) : hp, max: rolled };
}
