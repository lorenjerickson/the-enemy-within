import { cache } from "react";
/**
 * Worlds, campaigns and runs in SQLite (productization Phase 5b, P5b-1). An owner not set yet (a database from before any
 * GM existed) is the first GM.
 */
import type { CampaignId, Run, RunId, UserId, World, WorldId } from "@tew/domain";
import type { CampaignSummary, WorldsRepository } from "@tew/services/worlds";
import type { CampaignScope } from "@tew/services/scope";
import { db } from "@/lib/db/connection";

const OWNER = "COALESCE(owner_id, (SELECT MIN(user_id) FROM user_roles WHERE role = 'gm'))";

export const sqliteWorlds: WorldsRepository = {
  worlds: () => db.prepare<[], { id: number; ownerId: number; name: string; description: string }>(`SELECT id, ${OWNER} AS ownerId, name, description FROM worlds ORDER BY name`).all()
    .map((w): World => ({ id: w.id as WorldId, ownerId: w.ownerId as UserId, name: w.name, description: w.description })),
  campaigns: () => db.prepare<[], { id: number; worldId: number; ownerId: number; name: string }>(`SELECT id, world_id AS worldId, ${OWNER} AS ownerId, name FROM campaigns ORDER BY name`).all()
    .map((c): CampaignSummary => ({ id: c.id as CampaignId, worldId: c.worldId as WorldId, ownerId: c.ownerId as UserId, name: c.name })),
  runs: () => db.prepare<[], { id: number; campaignId: number; ownerId: number; name: string }>(`SELECT id, campaign_id AS campaignId, ${OWNER} AS ownerId, name FROM runs ORDER BY name`).all()
    .map((r): Run => ({ id: r.id as RunId, campaignId: r.campaignId as CampaignId, ownerId: r.ownerId as UserId, name: r.name })),
  createWorld: (ownerId, name, description) => Number(db.prepare("INSERT INTO worlds (owner_id, name, description) VALUES (?, ?, ?)").run(ownerId, name, description).lastInsertRowid) as WorldId,
};

/** Storage for a world's catalogue accepts any world that exists (P5b-4a); campaign data is still Campaign 1's only. */
export function knownWorld(scope: { worldId: number }): void {
  if (!worldExists(scope.worldId)) throw new Error(`No world ${scope.worldId}`);
}
const worldExists = cache((id: number) => !!db.prepare<[number], { id: number }>("SELECT id FROM worlds WHERE id = ?").get(id)); // once per render

/** Where a run is, from storage: its campaign and that campaign's world (P5b-5). */
/** …and which run it is (`runId`): play reads the run's pinned campaign version (P5b-7c). */
export const runScope = cache((runId: number): CampaignScope & { runId: number } => {
  const r = db.prepare<[number], { worldId: number; campaignId: number }>("SELECT c.world_id AS worldId, r.campaign_id AS campaignId FROM runs r JOIN campaigns c ON c.id = r.campaign_id WHERE r.id = ?").get(runId);
  if (!r) throw new Error(`No run ${runId}`);
  return { worldId: r.worldId as WorldId, campaignId: r.campaignId as CampaignId, runId };
});

/** Storage for a run's game state accepts a run that's there, in that campaign and world (P5b-7d; never a default). */
export function knownRun(scope: { worldId: number; campaignId: number; runId: number }): void {
  if (!runIn(scope.runId, scope.campaignId, scope.worldId)) throw new Error(`No run ${scope.runId} in campaign ${scope.campaignId}, world ${scope.worldId}`);
}
const runIn = cache((runId: number, campaignId: number, worldId: number) =>
  !!db.prepare<[number, number, number], { id: number }>("SELECT r.id FROM runs r JOIN campaigns c ON c.id = r.campaign_id WHERE r.id = ? AND r.campaign_id = ? AND c.world_id = ?").get(runId, campaignId, worldId));
