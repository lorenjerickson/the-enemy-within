/**
 * Worlds, campaigns and runs in SQLite (productization Phase 5b, P5b-1). An owner not set yet (a database from before any
 * GM existed) is the first GM.
 */
import type { CampaignId, Run, RunId, UserId, World, WorldId } from "@tew/domain";
import type { CampaignSummary, WorldsRepository } from "@tew/services/worlds";
import { db } from "@/lib/db/connection";

const OWNER = "COALESCE(owner_id, (SELECT MIN(user_id) FROM user_roles WHERE role = 'gm'))";

export const sqliteWorlds: WorldsRepository = {
  worlds: () => db.prepare<[], { id: number; ownerId: number; name: string; description: string }>(`SELECT id, ${OWNER} AS ownerId, name, description FROM worlds ORDER BY name`).all()
    .map((w): World => ({ id: w.id as WorldId, ownerId: w.ownerId as UserId, name: w.name, description: w.description })),
  campaigns: () => db.prepare<[], { id: number; worldId: number; ownerId: number; name: string }>(`SELECT id, world_id AS worldId, ${OWNER} AS ownerId, name FROM campaigns ORDER BY name`).all()
    .map((c): CampaignSummary => ({ id: c.id as CampaignId, worldId: c.worldId as WorldId, ownerId: c.ownerId as UserId, name: c.name })),
  runs: () => db.prepare<[], { id: number; campaignId: number; ownerId: number; name: string }>(`SELECT id, campaign_id AS campaignId, ${OWNER} AS ownerId, name FROM runs ORDER BY name`).all()
    .map((r): Run => ({ id: r.id as RunId, campaignId: r.campaignId as CampaignId, ownerId: r.ownerId as UserId, name: r.name })),
};
