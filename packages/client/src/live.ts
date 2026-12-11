import { io, type Socket } from "socket.io-client";
import { SOCKET_EVENTS, type DraftsChanged, type DraftsJoined, type ScopeRef } from "@wanderlust/contracts";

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
  /** Closes the connection (a page leaving). */
  close(): void;
};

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
    close() {
      socket?.close();
      socket = undefined;
    },
  };
}
