import { Body, Controller, Get, HttpCode, Inject, Post, Req } from "@nestjs/common";
import { CommandBus, CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { CommandRequest, CreateRun, type Accepted, type RunCard, type RunSession, type RunSessions, type RunView } from "@wanderlust/contracts";
import { placeTokens } from "./f4c.parts.ts";
import type { RunEvent, RunToken } from "@wanderlust/engine/run";
import { command, createRun, refused, type Appended, type CampaignScope, type RunScope } from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { REPOS, type Repos } from "./deps.ts";
import { RUN_QUEUE, type RunQueue } from "./runs.queue.ts";
import { RunsGateway } from "./runs.gateway.ts";
import { PRESENCE, Presence } from "./presence.ts";
import { partyOf } from "./f3c.players.ts";
import { summarize } from "@wanderlust/engine/sessionSummary";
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

/**
 * F6a2: what changed in the session being played (since it began): who the GM played for or kept out, discoveries
 * revealed, objectives settled, health changed and game time passed, in a line each.
 */
@CommandHandler(IssueRunCommand)
export class IssueRunCommandHandler implements ICommandHandler<IssueRunCommand, Appended> {
  constructor(
    @Inject(REPOS) private readonly repos: Repos,
    @Inject(RUN_QUEUE) private readonly queue: RunQueue,
    @Inject(RunsGateway) private readonly gateway: RunsGateway,
    @Inject(PRESENCE) private readonly presence: Presence,
  ) {}

  /** F6P3: the session's summary sections, naming the run's characters. */
  private async sections(scope: RunScope) {
    const events = (await this.repos.runs.read(scope)).map((r) => r.event);
    const names = new Map<string, string>();
    for (const e of events) if (e.type === "RunCharacterWritten" && e.fields.name) names.set(e.id, String(e.fields.name));
    for (const m of (await partyOf(this.repos, scope)).members) names.set(m.character.id, m.character.name);
    return summarize(events, names);
  }

  async execute({ scope, request: asked }: IssueRunCommand): Promise<Appended> {
    // F6a2: a session's summary starts with what changed while it was played; the GM's words follow.
    // F6P1: as play begins, who has the lobby or play page open is recorded as attending (never what a screen sent).
    const c = asked.command;
    const ending = c.type === "end-session" || (c.type === "open-session" && (await this.repos.runs.current(scope)).state.status === "in-session");
    // F6P3: the ended session keeps what it changed, in the old app's sections; the GM's words are its summary (Notes).
    let request = ending && (c.type === "end-session" || c.type === "open-session")
      ? { ...asked, command: { ...c, summary: (c.summary ?? "").trim(), sections: await this.sections(scope) } as never }
      : asked;
    if (request.command.type === "begin-session") {
      const party = await partyOf(this.repos, scope, this.presence);
      const present = party.members.filter((m) => party.present.includes(m.userId)).map((m) => ({ player: m.userId, name: m.character.name }));
      request = { ...request, command: { type: "begin-session", present } as never };
    }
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

  /** F6P3 (the old app's Sessions page): the run's sessions, the latest first, for its GM. */
  @Get(":r/sessions")
  @Needs({ as: "viewer" })
  async sessions(@Req() req: unknown): Promise<RunSessions> {
    const scope = signed(req).scope as RunScope;
    if (scope.as !== "gm") throw refused("gm-only", "Only the run's GM sees its sessions.");
    const by = new Map<number, RunSession>();
    const of = (n: number, at: Date, gameTime: number) => by.get(n) ?? by.set(n, { session: n, startedAt: at.toISOString(), beganAt: null, endedAt: null, gameTime, sections: [], notes: "" }).get(n)!;
    for (const r of await this.repos.runs.read(scope)) {
      const e = r.event;
      if (e.type === "SessionOpened") of(e.session, r.recordedAt, r.gameTime);
      if (e.type === "SessionBegun") of(e.session, r.recordedAt, r.gameTime).beganAt = r.recordedAt.toISOString();
      if (e.type === "SessionEnded") Object.assign(of(e.session, r.recordedAt, r.gameTime), { endedAt: r.recordedAt.toISOString(), sections: e.sections ?? [], notes: e.summary });
    }
    return { sessions: [...by.values()].sort((a, b) => b.session - a.session) };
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
