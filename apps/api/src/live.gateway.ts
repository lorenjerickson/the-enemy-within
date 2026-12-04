import { Body, Controller, ForbiddenException, Headers, HttpCode, Param, ParseIntPipe, Post } from "@nestjs/common";
import { WebSocketGateway, WebSocketServer, type OnGatewayConnection } from "@nestjs/websockets";
import type { Server, Socket } from "socket.io";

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
}

const room = (campaignId: number) => `campaign:${campaignId}`;

/** The web app's server calls this after anything that changes play (in place of a play page's next 3-second refresh). */
@Controller("campaigns")
export class LiveController {
  constructor(private readonly live: LiveGateway) {}

  @Post(":id/changed")
  @HttpCode(204)
  changed(@Param("id", ParseIntPipe) id: number, @Headers("x-tew-key") key: string | undefined, @Body() _body: unknown): void {
    if (key !== apiKey()) throw new ForbiddenException();
    this.live.changed(id);
  }
}
