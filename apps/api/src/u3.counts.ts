import { Controller, Get, Inject, Req } from "@nestjs/common";
import type { AreaCounts } from "@wanderlust/contracts";
import type { ArtifactKind } from "@wanderlust/domain";
import type { CampaignScope, ReadScope, WorldScope } from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { REPOS, type Repos } from "./deps.ts";

/**
 * U3 (Q4): the side navigation's counts, one call per world or campaign. Each is what that area's own list shows (the
 * scope's folded view: a campaign's changes and removals counted), so a count and its page agree.
 */
const AREAS: Record<string, ArtifactKind[]> = {
  atlas: ["location"], bestiary: ["creature"], items: ["item"], effects: ["effect"],
  rules: ["action", "script"], discoveries: ["discovery"], objectives: ["objective"],
};

async function tally(repos: Repos, s: ReadScope, areas: Record<string, ArtifactKind[]>): Promise<AreaCounts> {
  const kinds = [...new Set(Object.values(areas).flat())];
  const sizes = new Map(await Promise.all(kinds.map(async (k) => [k, (await repos.authoring.list(s, k)).length] as const)));
  return Object.fromEntries(Object.entries(areas).map(([area, ks]) => [area, ks.reduce((n, k) => n + sizes.get(k)!, 0)]));
}

@Controller("worlds/:w/counts")
export class WorldCountsController {
  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  @Get()
  async counts(@Req() req: unknown): Promise<AreaCounts> {
    const s = signed(req).scope as WorldScope;
    const [own, campaigns] = await Promise.all([
      tally(this.repos, s, { ...AREAS, characters: ["character"], professions: ["profession"], media: ["media"] }), // C1a: two entries
      this.repos.scopes.campaigns(s),
    ]);
    return { ...own, campaigns: campaigns.length };
  }
}

@Controller("worlds/:w/campaigns/:c/counts")
export class CampaignCountsController {
  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  @Get()
  async counts(@Req() req: unknown): Promise<AreaCounts> {
    const s = signed(req).scope as CampaignScope;
    const [own, runs] = await Promise.all([
      tally(this.repos, s, { ...AREAS, characters: ["character", "profession"] }),
      this.repos.runs.list(s),
    ]);
    return { ...own, runs: runs.length };
  }
}

export const U3_CONTROLLERS = [WorldCountsController, CampaignCountsController];
