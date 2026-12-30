import { Inject } from "@nestjs/common";
import { ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway, WebSocketServer, type OnGatewayConnection, type OnGatewayDisconnect } from "@nestjs/websockets";
import {
  PlaybackControl, PlaybackStart, RUN_EVENTS, RunJoin,
  type Pace, type PlaybackEnded, type PlaybackFrame, type PlaybackSpan, type PlaybackStarted, type RunJoined, type RunUpdate, type WatchInvite,
} from "@wanderlust/contracts";
import type { CampaignId, RunId, WorldId } from "@wanderlust/domain";
import { EMPTY, fold, foldAll } from "@wanderlust/engine/run";
import { isServiceError, newId, type Account, type Appended, type Recorded, type RunScope } from "@wanderlust/services";
import type { Server, Socket } from "socket.io";
import { proveViewer } from "./auth/guard.ts";
import { REPOS, type Repos } from "./deps.ts";
import { entry, namesFor, runView, stateView, updateFor, visibleTo } from "./runs.views.ts";

const room = (runId: string) => `run:${runId}`;
/** Past this many missed events a screen gets a fresh view instead of the changes one by one (API-17). */
export const REPLAY_LIMIT = 100;
/** As it happened, a quiet gap longer than this is shortened to QUIET_SHOWN (EV34; g4-tasks.md decision 7). */
const QUIET_MS = 10_000;
const QUIET_SHOWN_MS = 2_000;
const SPEED: Record<Exclude<Pace, "step">, number> = { "as-it-happened": 1, "4x": 4, "16x": 16 };

type Playing = {
  socket: Socket;
  frames: PlaybackFrame[];
  gaps: number[];
  next: number;
  pace: Pace;
  paused: boolean;
  timer?: NodeJS.Timeout;
};

const proveError = (e: unknown) => (isServiceError(e, "not-found") ? "not-found" : "forbidden") as "not-found" | "forbidden";

/**
 * The run's room and its playback on the live socket (G0e API-17, API-19; G0c EV23, EV33–EV35). It shares the drafts
 * gateway's server, whose middleware has already checked the token. A screen joins a run's room for the GM or an
 * admitted spectator, from the position its view reflects; after each commit every screen in the room gets its own
 * update. Playback reads the stream on the server, folds it and sends the same kind of frames at the pace asked.
 */
@WebSocketGateway({ cors: { origin: true } })
export class RunsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server!: Server;
  private readonly playing = new Map<string, Playing>();
  /** Who hears everything a run's log gets, first. */
  heard?: (by: RunScope, appended: Appended) => void;

  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  private async viewer(client: Socket, body: { worldId: string; campaignId: string | null; runId: string }) {
    const account = client.data.account as Account | undefined;
    if (!account) throw "unauthenticated";
    if (!body.campaignId) throw "not-found";
    return proveViewer(this.repos, account.id, { worldId: body.worldId as WorldId, campaignId: body.campaignId as CampaignId, runId: body.runId as RunId })
      .catch((e) => {
        throw proveError(e);
      });
  }

  /** Joins the run's room (leaving any other run's), then sends what the screen missed since its view. */
  @SubscribeMessage(RUN_EVENTS.join)
  async join(@ConnectedSocket() client: Socket, @MessageBody() body: unknown): Promise<RunJoined> {
    const parsed = RunJoin.safeParse(body);
    if (!parsed.success) return { ok: false, error: "not-found" };
    let scope: RunScope;
    try {
      scope = await this.viewer(client, parsed.data);
    } catch (error) {
      return { ok: false, error: error as "not-found" | "forbidden" | "unauthenticated" };
    }
    for (const r of client.rooms) if (r.startsWith("run:")) await client.leave(r);
    client.data.runScope = scope;
    await client.join(room(scope.runId));
    const missed = await this.repos.runs.read(scope, parsed.data.since);
    if (missed.length > REPLAY_LIMIT) client.emit(RUN_EVENTS.update, { kind: "fresh", runId: scope.runId, view: await runView(this.repos, scope) } satisfies RunUpdate);
    else if (missed.length) {
      const { state, position } = await this.repos.runs.current(scope);
      const appended: Appended = { position, events: missed, repeated: false, state };
      client.emit(RUN_EVENTS.update, updateFor(scope, appended, await namesFor(this.repos, scope, missed)));
    }
    return { ok: true };
  }

  /** After a commit: each screen in the run's room gets the update filtered for its viewer (EV23). */
  async published(by: RunScope, appended: Appended) {
    this.heard?.(by, appended);
    if (!this.server) return;
    const names = await namesFor(this.repos, by, appended.events);
    for (const socket of await this.server.in(room(by.runId)).fetchSockets()) {
      const scope = socket.data.runScope as RunScope | undefined;
      if (!scope || scope.runId !== by.runId) continue;
      socket.emit(RUN_EVENTS.update, updateFor(scope, appended, scope.as === "gm" ? names : new Map()));
    }
  }

  // ── playback ──

  @SubscribeMessage(RUN_EVENTS.playbackStart)
  async start(@ConnectedSocket() client: Socket, @MessageBody() body: unknown): Promise<PlaybackStarted> {
    const parsed = PlaybackStart.safeParse(body);
    if (!parsed.success) return { ok: false, error: "not-found" };
    let scope: RunScope;
    try {
      scope = await this.viewer(client, parsed.data);
    } catch (error) {
      return { ok: false, error: error as "not-found" | "forbidden" | "unauthenticated" };
    }
    const events = await this.repos.runs.read(scope);
    const span = spanOf(events, parsed.data.span);
    if (!span) return { ok: false, error: "nothing-to-play" };
    const before = foldAll(events.filter((e) => e.position < span.from).map((e) => e.event), EMPTY);
    const shown = events.filter((e) => e.position >= span.from && e.position <= span.to && visibleTo(scope, e));
    if (!shown.length) return { ok: false, error: "nothing-to-play" };
    const names = await namesFor(this.repos, scope, shown);
    const playbackId = newId();
    let state = before;
    const frames = shown.map((e, i): PlaybackFrame => {
      state = fold(state, e.event);
      return { playbackId, index: i + 1, total: shown.length, state: stateView(state), entry: entry(e, names) };
    });
    const gaps = shown.map((e, i) => {
      const gap = i ? e.recordedAt.getTime() - shown[i - 1]!.recordedAt.getTime() : 0;
      return gap > QUIET_MS ? QUIET_SHOWN_MS : gap;
    });
    const p: Playing = { socket: client, frames, gaps, next: 0, pace: parsed.data.pace, paused: false };
    this.playing.set(playbackId, p);
    setTimeout(() => this.advance(playbackId), 0);
    return { ok: true, playbackId, total: frames.length, state: stateView(before) };
  }

  @SubscribeMessage(RUN_EVENTS.playbackControl)
  control(@ConnectedSocket() client: Socket, @MessageBody() body: unknown): { ok: boolean } {
    const parsed = PlaybackControl.safeParse(body);
    const p = parsed.success ? this.playing.get(parsed.data.playbackId) : undefined;
    if (!parsed.success || !p || p.socket !== client) return { ok: false };
    const c = parsed.data;
    clearTimeout(p.timer);
    if (c.action === "stop") this.end(c.playbackId, "stopped");
    else if (c.action === "pause") p.paused = true;
    else if (c.action === "resume") (p.paused = false), this.schedule(c.playbackId);
    else if (c.action === "pace") (p.pace = c.pace), this.schedule(c.playbackId);
    else if (c.action === "step") this.emitNext(c.playbackId);
    return { ok: true };
  }

  /** Each signed-in screen hears what's for its account alone (a GM letting them watch a run). */
  handleConnection(client: Socket) {
    const account = client.data.account as Account | undefined;
    if (account) void client.join(`user:${account.id}`);
  }

  invited(userId: string, invite: WatchInvite) {
    this.server?.to(`user:${userId}`).emit(RUN_EVENTS.invited, invite);
  }

  handleDisconnect(client: Socket) {
    for (const [id, p] of this.playing) if (p.socket === client) this.end(id, "stopped");
  }

  private emitNext(id: string) {
    const p = this.playing.get(id);
    if (!p) return;
    const frame = p.frames[p.next++];
    if (frame) p.socket.emit(RUN_EVENTS.playbackFrame, frame);
    if (p.next >= p.frames.length) this.end(id, "finished");
  }

  private advance(id: string) {
    const p = this.playing.get(id);
    if (!p) return;
    this.emitNext(id);
    this.schedule(id);
  }

  /** The next frame after its gap at the pace asked; at "step" or paused, it waits for the viewer. */
  private schedule(id: string) {
    const p = this.playing.get(id);
    if (!p || p.paused || p.pace === "step") return;
    clearTimeout(p.timer);
    p.timer = setTimeout(() => this.advance(id), (p.gaps[p.next] ?? 0) / SPEED[p.pace]);
  }

  private end(id: string, reason: PlaybackEnded["reason"]) {
    const p = this.playing.get(id);
    if (!p) return;
    clearTimeout(p.timer);
    this.playing.delete(id);
    p.socket.emit(RUN_EVENTS.playbackEnded, { playbackId: id, reason } satisfies PlaybackEnded);
  }
}

/** A span's first and last positions: a session from its beginning to its end, or the whole run. */
function spanOf(events: Recorded[], span: PlaybackSpan): { from: number; to: number } | null {
  if (!events.length) return null;
  if (span.of === "whole-run") return { from: 1, to: events.at(-1)!.position };
  const begun = events.filter((e) => e.event.type === "SessionBegun");
  const session = span.of === "last-session" ? begun.length : span.session;
  const start = begun.find((e) => e.event.type === "SessionBegun" && e.event.session === session);
  if (!start) return null;
  const ended = events.find((e) => e.event.type === "SessionEnded" && e.event.session === session);
  return { from: start.position, to: ended?.position ?? events.at(-1)!.position };
}
