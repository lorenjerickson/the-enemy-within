import { io, type Socket } from "socket.io-client";
import {
  LIVE_EVENTS, RUN_EVENTS, SOCKET_EVENTS, type LivePong,
  type DraftsChanged, type DraftsJoined, type Pace, type PlaybackEnded, type PlaybackFrame, type PlaybackSpan, type PlaybackStarted,
  type RunAddress, type RunJoined, type RunUpdate, type ScopeRef, type WatchInvite,
} from "@wanderlust/contracts";

export type LiveOptions = {
  baseUrl: string;
  /** A fresh access token for each (re)connection: the browser gets it from the app's session (G3 decision 3). */
  token: () => Promise<string | null | undefined>;
};
export type Live = {
  /**
   * Hears every committed change to a scope's drafts (API-17), rejoining after a dropped connection. Answers a stop
   * function. `onRefused` hears a join the server refused (not the scope's GM, or signed out).
   */
  watch(scope: ScopeRef, onChange: (c: DraftsChanged) => void, onRefused?: (r: Exclude<DraftsJoined, { ok: true }>) => void): () => void;
  /**
   * Hears a run's updates (API-17). Each (re)join asks from `since()`, the position the screen shows, so a dropped
   * connection catches up on what it missed and is never left wrong. Answers a stop function.
   */
  watchRun(
    run: RunAddress,
    since: () => number,
    onUpdate: (u: RunUpdate) => void,
    onRefused?: (r: Exclude<RunJoined, { ok: true }>) => void,
    onConnection?: (connected: boolean) => void,
  ): () => void;
  /** Plays a span of the run back (API-19): frames arrive through `onFrame`; answers the controls, or why it can't. */
  playBack(
    run: RunAddress,
    span: PlaybackSpan,
    pace: Pace,
    onFrame: (f: PlaybackFrame) => void,
    onEnd: (e: PlaybackEnded) => void,
  ): Promise<{ ok: true; started: Extract<PlaybackStarted, { ok: true }>; pause(): void; resume(): void; step(): void; pace(p: Pace): void; stop(): void } | Exclude<PlaybackStarted, { ok: true }>>;
  /** Hears a GM letting this account watch a run, while any page is open. Answers a stop function. */
  onInvited(handler: (invite: WatchInvite) => void): () => void;
  /**
   * Measures the connection (U2): one ping's round trip in milliseconds, or null when there is no answer within
   * `timeoutMs`, or when not connected (the connection is down or too slow to use).
   */
  ping(timeoutMs?: number): Promise<number | null>;
  /**
   * W3b: the server's clock less this browser's, in milliseconds, from one ping (its answer carries the server's time,
   * taken halfway through the round trip), or null when not connected. Flicker in play runs on the server's clock.
   */
  clockOffset(timeoutMs?: number): Promise<number | null>;
  /**
   * Hears the connection's state (U2): "connected", "reconnecting" (dropped, trying again) or "down" (refused or
   * given up). Answers a stop function.
   */
  onState(handler: (state: LiveState) => void): () => void;
  /** Closes the connection (a page leaving). */
  close(): void;
};

export type LiveState = "connected" | "reconnecting" | "down";

/** The live connection, in the screens' terms: watch a world's or a campaign's drafts. One socket per page. */
export function live(o: LiveOptions): Live {
  let socket: Socket | undefined;
  const connect = () =>
    (socket ??= io(o.baseUrl, {
      transports: ["websocket"],
      auth: (cb) => void o.token().then((token) => cb({ token }), () => cb({})),
    }));
  return {
    watch(scope, onChange, onRefused) {
      const s = connect();
      const join = () =>
        void s.timeout(5000).emitWithAck(SOCKET_EVENTS.join, scope).then(
          (r: DraftsJoined) => (r.ok ? undefined : onRefused?.(r)),
          () => undefined, // no answer: the next reconnection joins again
        );
      const heard = (c: DraftsChanged) => {
        if (c.ref.scope.worldId === scope.worldId && c.ref.scope.campaignId === scope.campaignId) onChange(c);
      };
      s.on("connect", join);
      s.on(SOCKET_EVENTS.changed, heard);
      if (s.connected) join();
      return () => {
        s.off("connect", join);
        s.off(SOCKET_EVENTS.changed, heard);
      };
    },
    watchRun(run, since, onUpdate, onRefused, onConnection) {
      const s = connect();
      const join = () => {
        onConnection?.(true);
        void s.timeout(5000).emitWithAck(RUN_EVENTS.join, { ...run, since: since() }).then(
          (r: RunJoined) => (r.ok ? undefined : onRefused?.(r)),
          () => undefined,
        );
      };
      const dropped = () => onConnection?.(false);
      const heard = (u: RunUpdate) => {
        if (u.runId === run.runId) onUpdate(u);
      };
      s.on("connect", join);
      s.on("disconnect", dropped);
      s.on(RUN_EVENTS.update, heard);
      if (s.connected) join();
      return () => {
        s.off("connect", join);
        s.off("disconnect", dropped);
        s.off(RUN_EVENTS.update, heard);
      };
    },
    async playBack(run, span, pace, onFrame, onEnd) {
      const s = connect();
      if (!s.connected) await new Promise<void>((ok) => s.once("connect", () => ok()));
      const started: PlaybackStarted = await s.timeout(5000).emitWithAck(RUN_EVENTS.playbackStart, { ...run, span, pace });
      if (!started.ok) return started;
      const id = started.playbackId;
      const frame = (f: PlaybackFrame) => f.playbackId === id && onFrame(f);
      const ended = (e: PlaybackEnded) => {
        if (e.playbackId !== id) return;
        s.off(RUN_EVENTS.playbackFrame, frame);
        s.off(RUN_EVENTS.playbackEnded, ended);
        onEnd(e);
      };
      s.on(RUN_EVENTS.playbackFrame, frame);
      s.on(RUN_EVENTS.playbackEnded, ended);
      const control = (c: object) => void s.emit(RUN_EVENTS.playbackControl, { playbackId: id, ...c });
      return {
        ok: true, started,
        pause: () => control({ action: "pause" }),
        resume: () => control({ action: "resume" }),
        step: () => control({ action: "step" }),
        pace: (p: Pace) => control({ action: "pace", pace: p }),
        stop: () => control({ action: "stop" }),
      };
    },
    onInvited(handler) {
      const s = connect();
      s.on(RUN_EVENTS.invited, handler);
      return () => void s.off(RUN_EVENTS.invited, handler);
    },
    async ping(timeoutMs = 5000) {
      const s = socket;
      if (!s?.connected) return null;
      const start = performance.now();
      try {
        await (s.timeout(timeoutMs).emitWithAck(LIVE_EVENTS.ping, { sent: Date.now() }) as Promise<LivePong>);
        return Math.round(performance.now() - start);
      } catch {
        return null;
      }
    },
    async clockOffset(timeoutMs = 5000) {
      const s = socket;
      if (!s?.connected) return null;
      const start = performance.now(), sent = Date.now();
      try {
        const pong = (await s.timeout(timeoutMs).emitWithAck(LIVE_EVENTS.ping, { sent })) as LivePong;
        return pong.at - (sent + (performance.now() - start) / 2);
      } catch {
        return null;
      }
    },
    onState(handler) {
      const s = connect();
      const up = () => handler("connected");
      const dropped = () => handler("reconnecting");
      const refused = () => handler(s.active ? "reconnecting" : "down");
      const gaveUp = () => handler("down");
      s.on("connect", up);
      s.on("disconnect", dropped);
      s.on("connect_error", refused);
      s.io.on("reconnect_failed", gaveUp);
      if (s.connected) up();
      return () => {
        s.off("connect", up);
        s.off("disconnect", dropped);
        s.off("connect_error", refused);
        s.io.off("reconnect_failed", gaveUp);
      };
    },
    close() {
      socket?.close();
      socket = undefined;
    },
  };
}
