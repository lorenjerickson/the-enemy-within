/**
 * A campaign adds to its world's catalogue (P5b-6; docs/work-areas.md): a row with no campaign is the world's, one with a
 * campaign is that campaign's own. The World area sees and edits the world's; a campaign (and its runs) sees both but
 * edits only its own.
 */
import { db } from "@/lib/db/connection";

/** The rows a level sees: bind `seenBy(campaignId)` for its `?`. */
export const SEEN = "(campaign_id IS NULL OR campaign_id = ?)";
export const seenBy = (campaignId?: number): number => campaignId ?? 0; // no campaign has id 0: the world's alone

/** A row is edited only where it was made: the world's in the World area, a campaign's in that campaign. */
export function assertEditable(table: "items" | "creatures" | "effects" | "library_scripts", id: number, campaignId?: number): void {
  const row = db.prepare<[number], { c: number | null }>(`SELECT campaign_id AS c FROM ${table} WHERE id = ?`).get(id);
  if (row && (row.c ?? undefined) !== campaignId) throw new Error(row.c === null ? "From the world: read-only here." : "From a campaign: read-only here.");
}

/** The campaign a scope is in, if any: a world's scope has none (the World area), a campaign's or run's has one. */
export const campaignOf = (scope: { worldId: number; campaignId?: number }): number | undefined => scope.campaignId;

/** What an item or creature grants (its actions, its standing effects) is edited where the item or creature is (ranks: P5b-6b). */
export function assertGrantorEditable(owner: { item_id: number } | { creature_id: number } | { rank_id: number }, campaignId?: number): void {
  if ("item_id" in owner) assertEditable("items", owner.item_id, campaignId);
  else if ("creature_id" in owner) assertEditable("creatures", owner.creature_id, campaignId);
}
