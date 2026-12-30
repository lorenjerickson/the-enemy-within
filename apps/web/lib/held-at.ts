import type { ScopeRef } from "@wanderlust/contracts";

/** Where the pages of what a world holds are: the world's own, or a campaign's copy of it. */
export const homeOf = (at: ScopeRef) => `/worlds/${at.worldId}${at.campaignId ? `/campaigns/${at.campaignId}` : ""}`;
