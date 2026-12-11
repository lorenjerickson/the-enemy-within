import { Inject, BadRequestException, Body, Controller, ForbiddenException, Headers, HttpCode, Param, ParseIntPipe, Post } from "@nestjs/common";
import { WebSocketGateway, WebSocketServer, type OnGatewayConnection } from "@nestjs/websockets";
import type { Server, Socket } from "socket.io";
import { Needs } from "./auth/needs.ts";

/** Who may tell the gateway something changed: the web app's server, by a shared key (API_KEY). */
export const apiKey = () => process.env.API_KEY ?? "dev-only-key";

/** Play pages connect here; each joins its campaign's room, so campaigns played at once (Phase 5b) only hear their own. */
@WebSocketGateway({ cors: { origin: true, credentials: true } })
export class LiveGateway implements OnGatewayConnection {
  @WebSocketServer() server!: Server;

  handleConnection(client: Socket): void {
    const campaign = Number(client.handshake.query.campaign);
    if (Number.isInteger(campaign) && campaign > 0) void client.join(room(campaign));
    else client.disconnect(true);
  }

  /** Tells every play page in a campaign that something changed there (they refresh). */
  changed(campaignId: number): void {
    this.server.to(room(campaignId)).emit("changed");
  }

  /** Tells the campaign's play pages that a walk, a ping or a script's effect was recorded on a level (they fetch it). */
  news(campaignId: number, news: News): void {
    this.server.to(room(campaignId)).emit("news", news);
  }
}

/** What was recorded, and on which level. */
export type News = { kind: "walk" | "ping" | "fx"; levelId: number };
const KINDS = new Set(["walk", "ping", "fx"]);

const room = (campaignId: number) => `campaign:${campaignId}`;

/** The web app's server calls this after anything that changes play (in place of a play page's next 3-second refresh). */
@Controller("campaigns")
@Needs({ public: true }) // its own key, from the web app's server (the G2 guard is for people)
export class LiveController {
  constructor(@Inject(LiveGateway) private readonly live: LiveGateway) {}

  @Post(":id/changed")
  @HttpCode(204)
  changed(@Param("id", ParseIntPipe) id: number, @Headers("x-tew-key") key: string | undefined, @Body() _body: unknown): void {
    if (key !== apiKey()) throw new ForbiddenException();
    this.live.changed(id);
  }

  @Post(":id/news")
  @HttpCode(204)
  news(@Param("id", ParseIntPipe) id: number, @Headers("x-tew-key") key: string | undefined, @Body() body: { kind?: unknown; levelId?: unknown }): void {
    if (key !== apiKey()) throw new ForbiddenException();
    const levelId = Number(body?.levelId);
    if (!KINDS.has(String(body?.kind)) || !Number.isInteger(levelId)) throw new BadRequestException();
    this.live.news(id, { kind: body.kind as News["kind"], levelId });
  }
}
