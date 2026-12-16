import { Inject } from "@nestjs/common";
import { MessageBody, ConnectedSocket, SubscribeMessage, WebSocketGateway, WebSocketServer, type OnGatewayInit } from "@nestjs/websockets";
import { DraftsJoin, LIVE_EVENTS, LivePing, SOCKET_EVENTS, type LivePong, type DraftsChanged, type DraftsJoined, type ScopeRef } from "@wanderlust/contracts";
import type { CampaignId, WorldId } from "@wanderlust/domain";
import { isServiceError, signIn, type Account } from "@wanderlust/services";
import type { Server, Socket } from "socket.io";
import { REPOS, SETTINGS, VERIFY, type Drafts, type Repos, type Settings } from "./deps.ts";
import type { Verify } from "./auth/tokens.ts";

const room = (s: ScopeRef) => `drafts:${s.worldId}:${s.campaignId ?? "-"}`;

/**
 * The live gateway (G0e API-17; G3): a screen connects with its access token, checked like a request's, and joins a
 * world's or a campaign's drafts room; only the GM who owns it may (Loren, 2026-12-11). Committed changes are sent
 * to the room as `drafts.changed`. Run rooms and replay come with G4's events.
 */
@WebSocketGateway({ cors: { origin: true } })
export class DraftsGateway implements OnGatewayInit, Drafts {
  @WebSocketServer() server!: Server;

  constructor(
    @Inject(REPOS) private readonly repos: Repos,
    @Inject(VERIFY) private readonly verify: Verify,
    @Inject(SETTINGS) private readonly settings: Settings,
  ) {}

  /** The token is checked before the connection is accepted: a bad one is refused ("unauthenticated"). */
  afterInit(server: Server) {
    server.use((client, next) => {
      const token = String((client.handshake.auth as { token?: unknown })?.token ?? "");
      this.verify(token)
        .then((claims) => signIn(this.repos.accounts, claims, this.settings.firstAdminEmail))
        .then((account) => {
          client.data.account = account;
          next();
        }, () => next(new Error("unauthenticated")));
    });
  }

  /** Joins the scope's drafts room, leaving any other: a screen shows one scope at a time. */
  @SubscribeMessage(SOCKET_EVENTS.join)
  async join(@ConnectedSocket() client: Socket, @MessageBody() body: unknown): Promise<DraftsJoined> {
    const account = client.data.account as Account | undefined;
    if (!account) return { ok: false, error: "unauthenticated" };
    const parsed = DraftsJoin.safeParse(body);
    if (!parsed.success) return { ok: false, error: "not-found" };
    const s = parsed.data;
    try {
      await this.repos.scopes.prove(account.id, { worldId: s.worldId as WorldId, campaignId: (s.campaignId ?? undefined) as CampaignId | undefined } as never, "gm");
    } catch (e) {
      return { ok: false, error: isServiceError(e, "not-found") ? "not-found" : "forbidden" };
    }
    for (const r of client.rooms) if (r.startsWith("drafts:")) await client.leave(r);
    await client.join(room(s));
    return { ok: true };
  }

  /** Answers a screen's ping at once (U2): the screen measures the round trip from its own `sent`. */
  @SubscribeMessage(LIVE_EVENTS.ping)
  ping(@MessageBody() body: unknown): LivePong {
    const parsed = LivePing.safeParse(body);
    return { sent: parsed.success ? parsed.data.sent : 0, at: Date.now() };
  }

  changed(change: DraftsChanged) {
    this.server?.to(room(change.ref.scope)).emit(SOCKET_EVENTS.changed, change);
  }
}
