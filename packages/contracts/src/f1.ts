import { z } from "zod";
import { CampaignCard, Version } from "./g3.ts";
import { RunStatus } from "./g4.ts";

/**
 * F1's API contracts (docs/spec/f1-tasks.md): campaign versions, runs pinned to them, updating a pin with a preview
 * (G0e API-10's rebase and rebase-preview), renaming, and the dashboard with what was opened last (G0a A6, A7).
 */
const Id = z.uuid();
const Number_ = z.number().int().positive();

/** POST …/versions: publishing, with an optional note (a world's or a campaign's). */
export const PublishVersion = z.object({ note: z.string().trim().max(500).nullable().optional() });
export type PublishVersion = z.infer<typeof PublishVersion>;
/** A published version of a campaign: numbered like a world's, with its note and the world version it pins. */
export const CampaignVersion = Version.extend({ worldVersion: Number_.nullable() });
export type CampaignVersion = z.infer<typeof CampaignVersion>;

/** PUT …/name: renaming a world, a campaign or a run. */
export const RenameScope = z.object({ name: z.string().trim().min(1).max(120) });
export type RenameScope = z.infer<typeof RenameScope>;

// ── updating a pin (API-10, M10a) ──

/** POST …/rebase: moves the pin to a newer published version of the level above, all or nothing. */
export const Rebase = z.object({ to: Number_ });
export type Rebase = z.infer<typeof Rebase>;

/** One artifact the update would bring in: added, changed (which fields) or removed upstream. */
export const RebaseChange = z.object({
  /** Any artifact kind the versions hold (items, media…), not only the kinds G3's authoring calls cover. */
  kind: z.string(),
  id: Id,
  name: z.string(),
  change: z.enum(["added", "changed", "removed"]),
  fields: z.array(z.string()),
});
export type RebaseChange = z.infer<typeof RebaseChange>;
/**
 * A conflict (M10a): changed on both sides since the base version (with the fields both changed), or removed upstream
 * while this level still changed it. Until the choosing view exists (G0b question 9), this level's own value is kept.
 */
export const RebaseConflict = z.object({
  kind: z.string(),
  id: Id,
  name: z.string(),
  reason: z.enum(["changed-both", "removed-upstream"]),
  fields: z.array(z.string()),
});
export type RebaseConflict = z.infer<typeof RebaseConflict>;
/** GET …/rebase-preview?to=N: what updating from the pinned version to N would do. Nothing changes. */
export const RebasePreview = z.object({
  from: Number_.nullable(),
  to: Number_,
  changes: z.array(RebaseChange),
  conflicts: z.array(RebaseConflict),
});
export type RebasePreview = z.infer<typeof RebasePreview>;

// ── runs pinned to campaign versions ──

/**
 * A run's pin: the campaign version it plays, and the latest published (newer is offered as an update). Null only for
 * a run made before F1, when runs could start without a published version.
 */
export const RunPin = z.object({ pinnedVersion: Number_.nullable(), latestVersion: Number_.nullable() });
export type RunPin = z.infer<typeof RunPin>;

// ── the dashboard (A6): worlds, their campaigns, their runs, by name, the last opened marked ──

/** PUT /me/opened: the world, campaign or run just opened (the screens send it as they open one). */
export const Opened = z.object({ worldId: Id, campaignId: Id.nullable(), runId: Id.nullable() });
export type Opened = z.infer<typeof Opened>;

export const DashboardRun = RunPin.extend({ id: Id, name: z.string(), status: RunStatus, lastOpened: z.boolean() });
export type DashboardRun = z.infer<typeof DashboardRun>;
export const DashboardCampaign = CampaignCard.extend({ lastOpened: z.boolean(), runs: z.array(DashboardRun) });
export type DashboardCampaign = z.infer<typeof DashboardCampaign>;
export const DashboardWorld = z.object({ id: Id, name: z.string(), lastOpened: z.boolean(), campaigns: z.array(DashboardCampaign) });
export type DashboardWorld = z.infer<typeof DashboardWorld>;
/** GET /dashboard: the GM's worlds; at each level by name, the last opened marked. */
export const Dashboard = z.object({ worlds: z.array(DashboardWorld) });
export type Dashboard = z.infer<typeof Dashboard>;

/** F1's paths (G6's style). */
export const F1_ROUTES = {
  dashboard: () => `/dashboard`,
  opened: () => `/me/opened`,
  worldName: (w: string) => `/worlds/${w}/name`,
  campaignName: (w: string, c: string) => `/worlds/${w}/campaigns/${c}/name`,
  runName: (w: string, c: string, r: string) => `/worlds/${w}/campaigns/${c}/runs/${r}/name`,
  campaignVersions: (w: string, c: string) => `/worlds/${w}/campaigns/${c}/versions`,
  campaignRebase: (w: string, c: string) => `/worlds/${w}/campaigns/${c}/rebase`,
  campaignRebasePreview: (w: string, c: string, to: number) => `/worlds/${w}/campaigns/${c}/rebase-preview?to=${to}`,
  runPin: (w: string, c: string, r: string) => `/worlds/${w}/campaigns/${c}/runs/${r}/pin`,
  runRebase: (w: string, c: string, r: string) => `/worlds/${w}/campaigns/${c}/runs/${r}/rebase`,
  runRebasePreview: (w: string, c: string, r: string, to: number) => `/worlds/${w}/campaigns/${c}/runs/${r}/rebase-preview?to=${to}`,
} as const;
