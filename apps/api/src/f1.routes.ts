import { byName } from "@wanderlust/contracts";
import { Body, Controller, Get, HttpCode, Inject, Post, Put, Query, Req } from "@nestjs/common";
import { z } from "zod";
import {
  Opened, PublishVersion, Rebase, RenameScope,
  type CampaignVersion, type Dashboard, type DashboardCampaign, type DashboardWorld, type RebasePreview, type RunPin,
} from "@wanderlust/contracts";
import {
  planCampaignRebase, planRunRebase, rebaseCampaign, rebaseRun,
  type CampaignScope, type Comparison, type PublishedVersion, type RunScope, type WorldScope,
} from "@wanderlust/services";
import { TURN_OF_THE_CENTURY, type CampaignId, type RunId, type WorldId } from "@wanderlust/domain";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { REPOS, type Repos } from "./deps.ts";
import { RUN_QUEUE, type RunQueue } from "./runs.queue.ts";
import { RunsGateway } from "./runs.gateway.ts";
import { placeTokens } from "./f4c.parts.ts";

/**
 * F1's calls (packages/contracts/src/f1.ts; G0e API-10, G0a A6, A7): the dashboard and what was opened last,
 * renaming, a campaign's versions, and updating a campaign's or a run's pin with its preview first.
 */
const versionView = (v: PublishedVersion): CampaignVersion =>
  ({ id: v.id, number: v.number, publishedAt: v.publishedAt.toISOString(), note: v.note, worldVersion: v.base });
const previewView = (from: PublishedVersion | null, to: PublishedVersion, c: Comparison): RebasePreview =>
  ({ from: from?.number ?? null, to: to.number, changes: c.changes, conflicts: c.conflicts });
const versionNumber = (to: unknown) => z.coerce.number().int().positive().parse(to);

@Controller()
export class DashboardController {
  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  /** The GM's worlds, each with its campaigns, each with its runs; at each level by name, with the last opened marked. */
  @Get("dashboard")
  async dashboard(@Req() req: unknown): Promise<Dashboard> {
    const user = signed(req).account.id;
    const { scopes, authoring, runs } = this.repos;
    const [all, last] = await Promise.all([scopes.worldsOf(user), scopes.openedLast(user)]);
    // Worlds on Turn of the Century are kept, and no longer open (Loren, 2026-12-30).
    const worlds = all.filter((w) => w.systemId !== TURN_OF_THE_CENTURY);
    const out: DashboardWorld[] = [];
    for (const w of worlds) {
      const ws = await scopes.prove(user, { worldId: w.id }, "gm");
      const latestWorld = (await authoring.versions(ws))[0]?.number ?? null;
      const campaigns: DashboardCampaign[] = [];
      for (const c of await scopes.campaigns(ws)) {
        const cs = await scopes.prove(user, { worldId: w.id, campaignId: c.id }, "gm");
        const [versions, pins, listing] = await Promise.all([authoring.versions(cs), scopes.runs(cs), runs.list(cs)]);
        const numberOf = (id: string | null) => versions.find((v) => v.id === id)?.number ?? null;
        campaigns.push({
          id: c.id, name: c.name, pinnedVersion: c.pinnedWorldVersionNumber, latestVersion: latestWorld, lastOpened: last.campaignId === c.id,
          runs: byName(listing.map((r) => ({
            id: r.id, name: r.name, status: r.state.status, lastOpened: last.runId === r.id,
            pinnedVersion: numberOf(pins.find((p) => p.id === r.id)?.pinnedCampaignVersionId ?? null), latestVersion: versions[0]?.number ?? null,
          }))),
        });
      }
      out.push({ id: w.id, name: w.name, lastOpened: last.worldId === w.id, campaigns: byName(campaigns) });
    }
    return { worlds: byName(out) };
  }

  /** The screens say what they opened; only levels the user can open as GM are kept. */
  @Put("me/opened")
  @HttpCode(204)
  async opened(@Req() req: unknown, @Body() body: unknown): Promise<void> {
    const o = Opened.parse(body);
    const user = signed(req).account.id;
    const at = { worldId: o.worldId as WorldId, campaignId: (o.campaignId ?? undefined) as CampaignId | undefined, runId: (o.runId ?? undefined) as RunId | undefined };
    if (at.runId && !at.campaignId) return;
    await this.repos.scopes.prove(user, at as never, "gm");
    await this.repos.scopes.open(user, at);
  }

  @Put("worlds/:w/name")
  @HttpCode(204)
  @Needs({ changes: true })
  async renameWorld(@Req() req: unknown, @Body() body: unknown) {
    await this.repos.scopes.rename(signed(req).scope as WorldScope, RenameScope.parse(body).name);
  }

  @Put("worlds/:w/campaigns/:c/name")
  @HttpCode(204)
  @Needs({ changes: true })
  async renameCampaign(@Req() req: unknown, @Body() body: unknown) {
    await this.repos.scopes.rename(signed(req).scope as CampaignScope, RenameScope.parse(body).name);
  }

  @Put("worlds/:w/campaigns/:c/runs/:r/name")
  @HttpCode(204)
  @Needs({ changes: true })
  async renameRun(@Req() req: unknown, @Body() body: unknown) {
    await this.repos.scopes.rename(signed(req).scope as RunScope, RenameScope.parse(body).name);
  }
}

@Controller("worlds/:w/campaigns/:c")
export class CampaignVersionsController {
  constructor(
    @Inject(REPOS) private readonly repos: Repos,
    @Inject(RUN_QUEUE) private readonly queue: RunQueue,
    @Inject(RunsGateway) private readonly gateway: RunsGateway,
  ) {}

  private world = (s: CampaignScope) => this.repos.scopes.prove(s.userId, { worldId: s.worldId }, "gm");
  private campaignOf = (s: RunScope) => this.repos.scopes.prove(s.userId, { worldId: s.worldId, campaignId: s.campaignId }, "gm");

  @Post("versions")
  @Needs({ changes: true })
  async publish(@Req() req: unknown, @Body() body: unknown): Promise<CampaignVersion> {
    const { note } = PublishVersion.parse(body ?? {});
    return versionView(await this.repos.authoring.publish(signed(req).scope as CampaignScope, note ?? null));
  }

  @Get("versions")
  async versions(@Req() req: unknown): Promise<CampaignVersion[]> {
    return (await this.repos.authoring.versions(signed(req).scope as CampaignScope)).map(versionView);
  }

  @Get("rebase-preview")
  @Needs({ changes: true })
  async campaignPreview(@Req() req: unknown, @Query("to") to: unknown): Promise<RebasePreview> {
    const s = signed(req).scope as CampaignScope;
    const p = await planCampaignRebase(this.repos, s, await this.world(s), versionNumber(to));
    return previewView(p.from, p.target, p.comparison);
  }

  @Post("rebase")
  @HttpCode(200)
  @Needs({ changes: true })
  async campaignRebase(@Req() req: unknown, @Body() body: unknown): Promise<RebasePreview> {
    const s = signed(req).scope as CampaignScope;
    const p = await rebaseCampaign(this.repos, s, await this.world(s), Rebase.parse(body).to);
    return previewView(p.from, p.target, p.comparison);
  }

  @Get("runs/:r/pin")
  async runPin(@Req() req: unknown): Promise<RunPin> {
    const s = signed(req).scope as RunScope;
    const cs = await this.campaignOf(s);
    const [versions, runs] = await Promise.all([this.repos.authoring.versions(cs), this.repos.scopes.runs(cs)]);
    const pinned = runs.find((r) => r.id === s.runId)?.pinnedCampaignVersionId ?? null;
    return { pinnedVersion: versions.find((v) => v.id === pinned)?.number ?? null, latestVersion: versions[0]?.number ?? null };
  }

  @Get("runs/:r/rebase-preview")
  @Needs({ changes: true })
  async runPreview(@Req() req: unknown, @Query("to") to: unknown): Promise<RebasePreview> {
    const s = signed(req).scope as RunScope;
    const cs = await this.campaignOf(s);
    const p = await planRunRebase(this.repos, s, cs, await this.world(cs), versionNumber(to));
    return previewView(p.from, p.target, p.comparison);
  }

  /** Through the run's queue like any command, so it's ordered with play and every screen in the run hears of it. */
  @Post("runs/:r/rebase")
  @HttpCode(200)
  @Needs({ changes: true })
  async runRebase(@Req() req: unknown, @Body() body: unknown): Promise<RebasePreview> {
    const s = signed(req).scope as RunScope;
    const { to } = Rebase.parse(body);
    const cs = await this.campaignOf(s);
    const world = await this.world(cs);
    const p = await this.queue.run(s.runId, s.userId, "rebase", async () => {
      const r = await rebaseRun(this.repos, s, cs, world, to, `rebase:${s.runId}:${to}`);
      // F4e: the run's tokens set out again from the version it now reads.
      const placed = await placeTokens(this.repos, s, "updated", `tokens:${s.runId}:${to}`);
      return { ...r, placed };
    });
    if (!p.appended.repeated) await this.gateway.published(s, p.appended);
    if (p.placed && !p.placed.repeated) await this.gateway.published(s, p.placed);
    return previewView(p.from, p.target, p.comparison);
  }
}

export const F1_CONTROLLERS = [DashboardController, CampaignVersionsController];
