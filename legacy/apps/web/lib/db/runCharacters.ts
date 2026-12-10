/**
 * Characters as instances of creatures (P5b-7d-2b-1; docs/work-areas.md, "Characters"). A creature (the world's or the
 * campaign's) is the template: it gives what every instance shares, the guardrails (type, hit dice, movement, actions).
 * A character holds only what makes it unique, its `own` values, by field, over its template; which fields those may
 * be is OWN_FIELDS, here and nowhere else (moving a field on or off the list is a change to this list, not to the schema).
 *
 * The layers, nearest first: the run's own values (`run_characters.own`), the character it's the run's row of (one of
 * the GM's named characters, at the run's pinned campaign version, or a player's character: P5b-7d-2b-2), the template
 * (at the run's pin). A row whose character has left the run (`departed`) is the run's record, not read as in it. State that no
 * definition has (health rolled, who plays it, in the party) is the run row's. `run_character_sheets` resolves them for
 * every read; writes go to `run_characters` (state columns, or `own` through setOwn).
 */
import { db } from "@/lib/db/connection";
import { byId, ensureVersioned, from, pinOf } from "@/lib/db/versions";

/** The fields a character may hold its own value for: its column in the sheet, its key in the domain's sheet. */
export const OWN_FIELDS = {
  name: "name", description: "description", image: "image", token_overhead: "tokenOverhead", token_side: "tokenSide", height: "height",
  attributes: "attributes", equipment: "equipment", tags: "tags", rank_id: "rankId",
} as const;
export type OwnField = keyof typeof OWN_FIELDS;
/** Fields only the template gives (guardrails): a character can't change them. */
export const TEMPLATE_FIELDS = ["type", "health", "movement"] as const;
/** Own fields a creature has no value for: what an instance has when it has none of its own. */
const NO_TEMPLATE: Partial<Record<OwnField, string>> = { tags: "'[]'", rank_id: "NULL" };
/** Fields whose values are JSON (objects and arrays), kept as JSON in `own`. */
export const JSON_FIELDS = new Set<OwnField>(["attributes", "equipment", "tags"]);

/** The view's SQL, from the lists above. */
function sheetsSql(): string {
  const def = "COALESCE(dv.own, dh.own, p.own)";
  const k = (f: string) => `CASE WHEN kc.id IS NOT NULL THEN kc.${f} WHEN kw.id IS NOT NULL THEN kw.${f} ELSE kh.${f} END`;
  const own = (Object.keys(OWN_FIELDS) as OwnField[]).map((f) =>
    `CASE WHEN json_type(r.own, '$.${f}') IS NOT NULL THEN json_extract(r.own, '$.${f}') WHEN json_type(${def}, '$.${f}') IS NOT NULL THEN json_extract(${def}, '$.${f}') ELSE ${NO_TEMPLATE[f] ?? k(f)} END AS ${f}`);
  const template = TEMPLATE_FIELDS.map((f) => `${k(f)} AS ${f}`);
  const creature = "COALESCE(dv.creature_id, dh.creature_id, p.creature_id, r.creature_id)";
  return `CREATE VIEW run_character_sheets AS SELECT r.id, r.run_id, r.campaign_character_id, r.player_character_id, r.player_id, r.in_party, r.hp, r.hp_max, r.hp_temp,
  ${creature} AS started_from, ${[...own, ...template].join(",\n  ")}
FROM run_characters r
LEFT JOIN runs ru ON ru.id = r.run_id
LEFT JOIN campaigns ca ON ca.id = ru.campaign_id
LEFT JOIN campaign_versions cv ON cv.campaign_id = ru.campaign_id AND cv.version = ru.campaign_version
LEFT JOIN campaign_characters_v dv ON dv.id = r.campaign_character_id AND dv.v_campaign = ru.campaign_id AND dv.v_version = ru.campaign_version
LEFT JOIN campaign_characters dh ON dh.id = r.campaign_character_id AND ru.campaign_version IS NULL
LEFT JOIN player_characters p ON p.id = r.player_character_id
LEFT JOIN creatures_v kc ON kc.id = ${creature} AND kc.v_campaign = ru.campaign_id AND kc.v_version = ru.campaign_version
LEFT JOIN creatures_v kw ON kw.id = ${creature} AND kw.v_campaign = 0 AND kw.v_world = ca.world_id AND kw.v_version = COALESCE(cv.world_version, ca.world_version)
LEFT JOIN creatures kh ON kh.id = ${creature}
WHERE r.departed = 0`;
}

/** (Re)makes the view when its SQL has changed; only once run_characters has its instance shape (see migrations). */
export function ensureCharacterSheets(): void {
  if (!db.prepare<[], { name: string }>("PRAGMA table_info(run_characters)").all().some((c) => c.name === "departed")) return;
  ensureVersioned("creatures");
  ensureVersioned("campaign_characters");
  const want = sheetsSql();
  const have = db.prepare<[], { sql: string }>("SELECT sql FROM sqlite_master WHERE type = 'view' AND name = 'run_character_sheets'").get()?.sql;
  if (have === want) return;
  db.transaction(() => { db.exec("DROP VIEW IF EXISTS run_character_sheets"); db.exec(want); })();
}
ensureCharacterSheets();

/** A value as `own` keeps it: JSON fields parsed (they arrive as JSON text or as values). */
const asOwn = (f: OwnField, v: unknown): unknown => (JSON_FIELDS.has(f) && typeof v === "string" ? JSON.parse(v) : v);

/**
 * Sets a character's own values (`where` picks the row: a run's, checked by the caller). Only OWN_FIELDS: a guardrail
 * or unknown field is refused.
 */
export function setOwn(table: "run_characters" | "campaign_characters", where: string, params: unknown[], values: Partial<Record<string, unknown>>): void {
  const entries = Object.entries(values);
  const bad = entries.find(([f]) => !(f in OWN_FIELDS));
  if (bad) throw new Error(`A character's ${bad[0]} comes from its template`);
  if (!entries.length) return;
  const set = entries.map(([f]) => `'$.${f}', json(?)`).join(", ");
  db.prepare(`UPDATE ${table} SET own = json_set(own, ${set}) WHERE ${where}`)
    .run(...entries.map(([f, v]) => JSON.stringify(asOwn(f as OwnField, v) ?? null)), ...params);
}

/** A domain sheet's values for the fields a character may hold its own value for, by field. */
export function sheetValues(sheet: Record<string, unknown>): Partial<Record<OwnField, unknown>> {
  return Object.fromEntries((Object.entries(OWN_FIELDS) as [OwnField, string][]).filter(([, k]) => k in sheet).map(([f, k]) => [f, sheet[k]]));
}

/** JSON with object keys sorted, so equal values compare equal whatever order they were written in. */
const canonical = (v: unknown): string => JSON.stringify(v, (_k, x: unknown) =>
  x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x);

/** Of a sheet's values, those that differ from what the character would have without them (`base`): its own values. */
export function ownValues(sheet: Partial<Record<OwnField, unknown>>, base: Partial<Record<OwnField, unknown>>): Record<string, unknown> {
  const same = (f: OwnField, a: unknown, b: unknown) => canonical(asOwn(f, a) ?? null) === canonical(asOwn(f, b) ?? null);
  return Object.fromEntries((Object.keys(OWN_FIELDS) as OwnField[]).filter((f) => f in sheet && !same(f, sheet[f], base[f])).map((f) => [f, asOwn(f, sheet[f])]));
}

/**
 * What a character would have without its run's own values: its campaign character's (if it's a copy of one) or its
 * player's character's (`player`) over its template, at the scope's pin. A save keeps as its own only what differs.
 */
export function baseOf(scope: Parameters<typeof pinOf>[0], def: number | null, creature: number, player: number | null = null): Partial<Record<OwnField, unknown>> {
  const pin = pinOf(scope);
  const d = def === null ? undefined : db.prepare<[number], { own: string; creature: number }>(`SELECT own, creature_id AS creature FROM ${from("campaign_characters", pin)} WHERE id = ?`).get(def);
  const k = db.prepare<[number], Record<string, unknown>>(`SELECT name, description, image, token_overhead, token_side, height, attributes, equipment FROM ${byId("creatures", pin)} WHERE id = ?`).get(d?.creature ?? creature) ?? {};
  const p = player === null ? undefined : db.prepare<[number], { own: string }>("SELECT own FROM player_characters WHERE id = ?").get(player);
  return { tags: "[]", rank_id: null, ...k, ...(d ? JSON.parse(d.own) : {}), ...(p ? JSON.parse(p.own) : {}) };
}

/** What a run's character is a row of, and which of its fields the run has its own value for (P5b-7d-2b-3). */
export type CharacterLayer = { kind: "campaign"; campaignCharacterId: number; changed: OwnField[] } | { kind: "player"; player: string } | { kind: "run" };

/** Each character's layer in a run, by character id (`scope` checked by the caller: its run's rows only). */
export function characterLayers(runId: number): Map<number, CharacterLayer> {
  const rows = db.prepare<[number], { id: number; def: number | null; owner: string | null; own: string }>(
    `SELECT r.id, r.campaign_character_id AS def, u.name AS owner, r.own FROM run_characters r
     LEFT JOIN player_characters p ON p.id = r.player_character_id LEFT JOIN users u ON u.id = p.user_id WHERE r.run_id = ? AND r.departed = 0`).all(runId);
  return new Map(rows.map((r): [number, CharacterLayer] => [r.id,
    r.def !== null ? { kind: "campaign", campaignCharacterId: r.def, changed: (Object.keys(JSON.parse(r.own)) as OwnField[]).filter((f) => f in OWN_FIELDS) }
    : r.owner !== null ? { kind: "player", player: r.owner } : { kind: "run" }]));
}

/** Puts one field of a run's character back to what it would be without the run's value (`where` picks the row). */
export function dropOwn(runId: number, id: number, field: OwnField): void {
  if (!(field in OWN_FIELDS)) throw new Error("Not a field a character holds");
  db.prepare("UPDATE run_characters SET own = json_remove(own, ?) WHERE id = ? AND run_id = ? AND departed = 0").run(`$.${field}`, id, runId);
}
