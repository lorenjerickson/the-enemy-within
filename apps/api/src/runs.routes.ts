import { Body, Controller, Get, HttpCode, Inject, Post, Req } from "@nestjs/common";
import { CommandBus, CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { CommandRequest, CreateRun, type Accepted, type RunCard, type RunView } from "@wanderlust/contracts";
import { placeTokens } from "./f4c.parts.ts";
import type { RunToken } from "@wanderlust/engine/run";
import { command, createRun, refused, type Appended, type CampaignScope, type RunScope } from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { REPOS, type Repos } from "./deps.ts";
import { RUN_QUEUE, type RunQueue } from "./runs.queue.ts";
import { RunsGateway } from "./runs.gateway.ts";
import { cardView, runView } from "./runs.views.ts";

/**
 * The G4 calls (packages/contracts/src/g4.ts; G0e API-12, API-15): a campaign's runs, a run's view for its GM or an
 * admitted spectator, and one command endpoint per run. A command goes through NestJS's command bus to its handler,
 * which takes its turn in the run's queue, appends under the run's lock and, once committed, sends each screen in the
 * run's room its update (EV7). The answer is only "accepted at position N": changes reach every screen, the asker's
 * too, by one path.
 */
export class IssueRunCommand {
  constructor(readonly scope: RunScope, readonly request: CommandRequest) {}
}

@CommandHandler(IssueRunCommand)
export class IssueRunCommandHandler implements ICommandHandler<IssueRunCommand, Appended> {
  constructor(
    @Inject(REPOS) private readonly repos: Repos,
    @Inject(RUN_QUEUE) private readonly queue: RunQueue,
    @Inject(RunsGateway) private readonly gateway: RunsGateway,
  ) {}

  async execute({ scope, request }: IssueRunCommand): Promise<Appended> {
    const appended = await this.queue.run(scope.runId, scope.userId, request.command.type, () =>
      command(this.repos.runs, scope, request.idempotencyKey, request.command, request.expectedPosition));
    if (!appended.repeated) await this.gateway.published(scope, appended);
    return appended;
  }
}

@Controller("worlds/:w/campaigns/:c/runs")
export class RunsController {
  constructor(
    @Inject(REPOS) private readonly repos: Repos,
    @Inject(CommandBus) private readonly bus: CommandBus,
  ) {}

  @Get()
  async list(@Req() req: unknown): Promise<RunCard[]> {
    return (await this.repos.runs.list(signed(req).scope as CampaignScope)).map(cardView);
  }

  @Post()
  @Needs({ changes: true })
  async create(@Req() req: unknown, @Body() body: unknown): Promise<RunView> {
    const { name } = CreateRun.parse(body);
    const campaign = signed(req).scope as CampaignScope;
    // F1: a run plays a published version of its campaign (work-areas.md), so one must exist first.
    if (!(await this.repos.authoring.versions(campaign)).length)
      throw refused("no-version", "Publish a version of this campaign first: runs play a published version.");
    const { scope } = await createRun(this.repos.runs, campaign, name);
    // F4e: the run's tokens, from the placements and the party's start of the version it plays.
    await placeTokens(this.repos, scope, "made", `tokens:${scope.runId}:made`);
    return runView(this.repos, scope);
  }

  @Get(":r")
  @Needs({ as: "viewer" })
  async view(@Req() req: unknown): Promise<RunView> {
    return runView(this.repos, signed(req).scope as RunScope);
  }

  /** F4e: the run's tokens where they start (the latest TokensPlaced), for its GM. */
  @Get(":r/tokens")
  @Needs({ as: "viewer" })
  async tokens(@Req() req: unknown): Promise<RunToken[]> {
    const scope = signed(req).scope as RunScope;
    if (scope.as !== "gm") throw refused("gm-only", "Only the run's GM sees its tokens before play.");
    const placed = (await this.repos.runs.read(scope)).map((r) => r.event).filter((e) => e.type === "TokensPlaced");
    return placed.length ? (placed[placed.length - 1] as { tokens: RunToken[] }).tokens : [];
  }

  @Post(":r/commands")
  @HttpCode(200)
  @Needs({ changes: true })
  async command(@Req() req: unknown, @Body() body: unknown): Promise<Accepted> {
    const request = CommandRequest.parse(body);
    const appended: Appended = await this.bus.execute(new IssueRunCommand(signed(req).scope as RunScope, request));
    return { position: appended.position, events: appended.events.length, repeated: appended.repeated };
  }
}

export const G4_CONTROLLERS = [RunsController];
