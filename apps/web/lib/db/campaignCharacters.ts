/**
 * The campaign's characters (P5b-7d-2b-1, 2b-3): the GM's named characters, each a unique instance of a creature, as
 * every run starts it (docs/work-areas.md, "Characters"). The Campaign area edits them as they are now; runs read them
 * at their pinned campaign version (run_character_sheets).
 */
import type { Creature } from "@/lib/catalog";
import { db } from "@/lib/db/connection";
import { listCreatures, parseCreature, toParams, type CreatureRow } from "@/lib/db/creatures";
import { ownValues, sheetValues, TEMPLATE_FIELDS } from "@/lib/db/runCharacters";
import { byId, from, pinOf } from "@/lib/db/versions";
import type { CampaignScope } from "@tew/services/scope";

export type CampaignCharacter = Creature & { basedOn: number; basedOnName: string };

const pinned = (scope: CampaignScope) => pinOf(scope); // the world at the campaign's pin, the campaign's own as they are now

/** The campaign's characters as the Campaign area sees them, by name. */
export function campaignCharacters(scope: CampaignScope): CampaignCharacter[] {
  return rows(scope, "WHERE d.campaign_id = ?", [scope.campaignId]);
}

/** One of the campaign's characters (undefined: not this campaign's). */
export function campaignCharacter(scope: CampaignScope, id: number): CampaignCharacter | undefined {
  return rows(scope, "WHERE d.campaign_id = ? AND d.id = ?", [scope.campaignId, id])[0];
}

/** What it may be based on: the world's creatures at the campaign's pin and the campaign's own. */
export const templates = (scope: CampaignScope): Creature[] => listCreatures(pinned(scope));

/** Saves one (new when `id` is null) as an instance of `creature`: its own values are what differ from it. */
export function saveCampaignCharacter(scope: CampaignScope, id: number | null, creature: number, sheet: Omit<Creature, "id">): number {
  const base = db.prepare<[number], Record<string, unknown>>(`SELECT name, description, image, token_overhead, token_side, height, attributes, equipment FROM ${byId("creatures", pinned(scope))} WHERE id = ?`).get(creature);
  if (!base) throw new Error("Base it on one of the world's or the campaign's creatures");
  const own = JSON.stringify(ownValues(sheetValues(toParams(sheet) as unknown as Record<string, unknown>), { tags: "[]", rank_id: null, ...base }));
  if (id === null) return Number(db.prepare("INSERT INTO campaign_characters (campaign_id, creature_id, own) VALUES (?, ?, ?)").run(scope.campaignId, creature, own).lastInsertRowid);
  const kept = JSON.parse(db.prepare<[number, number], { own: string }>("SELECT own FROM campaign_characters WHERE id = ? AND campaign_id = ?").get(id, scope.campaignId)?.own ?? "null");
  if (!kept) throw new Error("Not one of this campaign's characters");
  const merged = { ...Object.fromEntries(Object.entries(kept).filter(([f]) => f === "tags" || f === "rank_id")), ...JSON.parse(own) }; // tags and rank: not on the form
  db.prepare("UPDATE campaign_characters SET creature_id = ?, own = ? WHERE id = ? AND campaign_id = ?").run(creature, JSON.stringify(merged), id, scope.campaignId);
  return id;
}

/** Each with its own values over its template's (what only the template gives: TEMPLATE_FIELDS). */
function rows(scope: CampaignScope, where: string, params: number[]): CampaignCharacter[] {
  const k = byId("creatures", pinned(scope));
  const field = (f: string, alias: string) => (TEMPLATE_FIELDS as readonly string[]).includes(f) ? `k.${f} AS ${alias}`
    : `CASE WHEN json_type(d.own, '$.${f}') IS NOT NULL THEN json_extract(d.own, '$.${f}') ELSE k.${f} END AS ${alias}`;
  const cols = [["name", "name"], ["description", "description"], ["image", "image"], ["token_overhead", "tokenOverhead"], ["token_side", "tokenSide"],
    ["height", "height"], ["type", "type"], ["attributes", "attributes"], ["equipment", "equipment"], ["health", "health"], ["movement", "movement"]];
  return db.prepare<number[], CreatureRow & { basedOn: number; basedOnName: string }>(
    `SELECT d.id, d.creature_id AS basedOn, k.name AS basedOnName, ${cols.map(([f, a]) => field(f, a)).join(", ")}
     FROM ${from("campaign_characters", pinned(scope))} d JOIN ${k} k ON k.id = d.creature_id ${where} ORDER BY name`).all(...params)
    .map((r) => ({ ...r, ...parseCreature(r), basedOn: r.basedOn, basedOnName: r.basedOnName }));
}
