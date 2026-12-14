import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Req } from "@nestjs/common";
import { InvitePlayer, type CampaignPlayer, type CampaignPlayers, type InvitedPlayer, type MyCampaigns } from "@wanderlust/contracts";
import type { CampaignId, UserId } from "@wanderlust/domain";
import { notFound, refused, type Account, type CampaignPlayerRow, type CampaignScope } from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { MAILER, REPOS, SETTINGS, type Repos, type Settings } from "./deps.ts";
import { campaignInvitationMail } from "./mail/invitation.ts";
import type { Mailer } from "./mail/mailer.ts";

/**
 * F3c1: a campaign's players (docs/spec/f3-tasks.md). The campaign's GM invites someone by email (an account is made for
 * them, as a player, if they have none; one without the player role is given it), sees who's waiting and who joined,
 * and withdraws an invitation not yet accepted. The invited person sees their campaigns across worlds and joins.
 */

const joinLink = (base: string, campaignId: string) => `${base.replace(/\/$/, "")}/join/${campaignId}`;

const playerView = (base: string, campaignId: string, p: CampaignPlayerRow, a: Account | undefined): CampaignPlayer => ({
  userId: p.userId,
  email: a?.email ?? "",
  name: a?.name ?? null,
  status: p.withdrawnAt ? "withdrawn" : p.joinedAt ? "joined" : "waiting",
  invitedAt: p.invitedAt.toISOString(),
  joinedAt: p.joinedAt?.toISOString() ?? null,
  link: joinLink(base, campaignId),
});

@Controller("worlds/:w/campaigns/:c/players")
export class CampaignPlayersController {
  constructor(
    @Inject(REPOS) private readonly repos: Repos,
    @Inject(MAILER) private readonly mailer: Mailer,
    @Inject(SETTINGS) private readonly settings: Settings,
  ) {}
  private scope = (req: unknown) => signed(req).scope as CampaignScope;

  private async view(s: CampaignScope, rows: CampaignPlayerRow[]) {
    const accounts = await Promise.all(rows.map((p) => this.repos.accounts.byId(p.userId)));
    return rows.map((p, i) => playerView(this.settings.appBaseUrl, s.campaignId, p, accounts[i]));
  }

  @Get()
  async list(@Req() req: unknown): Promise<CampaignPlayers> {
    const s = this.scope(req);
    return { players: await this.view(s, await this.repos.scopes.campaignPlayers(s)) };
  }

  /** Invites by email: the account first if it's new (with its own invitation, as a player), then the campaign's. */
  @Post()
  @Needs({ changes: true })
  async invite(@Req() req: unknown, @Body() body: unknown): Promise<InvitedPlayer> {
    const s = this.scope(req);
    const me = signed(req).account;
    const { email, name } = InvitePlayer.parse(body);
    let account = await this.repos.accounts.byEmail(email);
    let accountInvitation: string | undefined;
    if (account?.removedAt) throw refused("removed", "That account has been removed.");
    if (!account) {
      const inv = await this.repos.accounts.invite(me.id, email, ["player"], name ?? null);
      accountInvitation = inv.id;
      account = await this.repos.accounts.byId(inv.userId);
      if (!account) throw notFound();
    } else if (!account.roles.includes("player")) {
      await this.repos.accounts.grant(account.id, "player");
    }
    await this.repos.scopes.invitePlayer(s, account.id);
    const [world, campaign] = await Promise.all([this.repos.scopes.world(s), this.repos.scopes.campaign(s)]);
    let sent = false;
    try {
      await this.mailer.send(campaignInvitationMail({
        to: account.email, gmName: me.name ?? me.email, campaignName: campaign.name, worldName: world.name,
        link: joinLink(this.settings.appBaseUrl, s.campaignId),
      }));
      if (accountInvitation) await this.repos.accounts.markSent(accountInvitation as never);
      sent = true;
    } catch (e) {
      console.warn(`Campaign invitation to ${account.email} not sent: ${e instanceof Error ? e.message : String(e)}`);
    }
    const row = (await this.repos.scopes.campaignPlayers(s)).find((p) => p.userId === account.id)!;
    return { player: (await this.view(s, [row]))[0]!, sent };
  }

  /** Takes back an invitation not yet accepted (refused once they've joined). */
  @Delete(":user")
  @HttpCode(204)
  @Needs({ changes: true })
  async withdraw(@Req() req: unknown, @Param("user") user: string) {
    await this.repos.scopes.withdrawPlayer(this.scope(req), user as UserId);
  }
}

@Controller("me/campaigns")
export class MyCampaignsController {
  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  private async view(user: UserId): Promise<MyCampaigns> {
    const rows = await this.repos.scopes.invitedTo(user);
    const gms = await Promise.all(rows.map((r) => this.repos.accounts.byId(r.gmUserId)));
    return {
      campaigns: rows.map((r, i) => ({
        worldId: r.worldId, worldName: r.worldName, campaignId: r.campaignId, campaignName: r.campaignName,
        gmName: gms[i]?.name ?? gms[i]?.email ?? null, status: r.joinedAt ? "joined" : "waiting",
        invitedAt: r.invitedAt.toISOString(), joinedAt: r.joinedAt?.toISOString() ?? null,
      })),
    };
  }

  /** The campaigns the signed-in person is invited to or has joined, in any world. */
  @Get()
  list(@Req() req: unknown) {
    return this.view(signed(req).account.id);
  }

  /** Accepts the invitation (again: no change); not found if there's none. Answers the list as it is now. */
  @Post(":c/join")
  async join(@Req() req: unknown, @Param("c") c: string) {
    const me = signed(req).account.id;
    await this.repos.scopes.joinCampaign(me, c as CampaignId);
    return this.view(me);
  }
}

export const F3C_CONTROLLERS = [CampaignPlayersController, MyCampaignsController];
