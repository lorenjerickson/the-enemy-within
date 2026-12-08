/**
 * The campaign's characters (P5b-7d-2b-1): the GM's named characters, each a unique instance of a creature, as every run
 * starts it (docs/work-areas.md, "Characters"). Its pages come in P5b-7d-2b-3; the story names them as where a discovery
 * is found.
 */
import { db } from "@/lib/db/connection";
import "@/lib/db/runCharacters";
import { byId, from, pinOf } from "@/lib/db/versions";
import type { CampaignScope } from "@tew/services/scope";

/** The campaign's characters where its scope reads (the Campaign area: as they are now), by name. */
export function campaignCharacters(scope: CampaignScope): { id: number; name: string }[] {
  const pin = pinOf(scope);
  return db.prepare<[number], { id: number; name: string }>(
    `SELECT d.id, COALESCE(json_extract(d.own, '$.name'), k.name) AS name FROM ${from("campaign_characters", pin)} d
     LEFT JOIN ${byId("creatures", pin)} k ON k.id = d.creature_id WHERE d.campaign_id = ? ORDER BY name`).all(scope.campaignId);
}
