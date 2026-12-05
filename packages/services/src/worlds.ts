/**
 * Worlds, their campaigns and the campaigns' runs (productization Phase 5b; docs/work-areas.md): who sees which on their
 * dashboard. Authoring and running inside them come in later milestones.
 */
import type { Campaign, Run, User, World } from "@tew/domain";
import { has, worldsToAuthor } from "./access.ts";

export type CampaignSummary = Pick<Campaign, "id" | "worldId" | "ownerId" | "name">;

export interface WorldsRepository {
  worlds(): World[];
  campaigns(): CampaignSummary[];
  runs(): Run[];
}

/** A GM's dashboard: their worlds, each with its campaigns, each with its runs. */
export type GmDashboard = { world: World; campaigns: { campaign: CampaignSummary; runs: Run[] }[] }[];

export interface WorldsService {
  /** What a GM sees: only the worlds they own (a player sees none). */
  dashboard(user: User): GmDashboard;
  run(id: number): Run | undefined;
  campaign(id: number): CampaignSummary | undefined;
  world(id: number): World | undefined;
}

export function worldsService(repo: WorldsRepository): WorldsService {
  return {
    dashboard(user) {
      if (!has(user, "gm")) return [];
      const campaigns = repo.campaigns(), runs = repo.runs();
      return worldsToAuthor(user, repo.worlds()).map((world) => ({
        world,
        campaigns: campaigns.filter((c) => c.worldId === world.id).map((campaign) => ({ campaign, runs: runs.filter((r) => r.campaignId === campaign.id) })),
      }));
    },
    run: (id) => repo.runs().find((r) => r.id === id),
    campaign: (id) => repo.campaigns().find((c) => c.id === id),
    world: (id) => repo.worlds().find((w) => w.id === id),
  };
}
