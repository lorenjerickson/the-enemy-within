import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put, Req } from "@nestjs/common";
import { alphabetical, CreateInvitation, CreateWorld, InviteWatcher, Rename, Role, type Invitation as InvitationView, type Me, type UserRow, type Users } from "@wanderlust/contracts";
import { TURN_OF_THE_CENTURY, type UserId } from "@wanderlust/domain";
import {
  grantRefusal, has, notFound, refused, revokeRefusal, suggestSecondAdmin,
  type Account, type Invitation, type RunScope, type WorldScope,
} from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { systemToPlay } from "./w1.world-home.ts";
import { RunsGateway } from "./runs.gateway.ts";
import { Needs } from "./auth/needs.ts";
import { MAILER, REPOS, SETTINGS, type Repos, type Settings } from "./deps.ts";
import { invitationMail, watchInvitationMail } from "./mail/invitation.ts";
import type { Mailer } from "./mail/mailer.ts";

/** The G2 calls (packages/contracts/src/g2.ts; docs/spec/g2-api.md). The guard has already checked who and where. */

const row = (a: Account): UserRow => ({ id: a.id, name: a.name, email: a.email, roles: a.roles, removed: !!a.removedAt });
const invitationView = (i: Invitation): InvitationView => ({
  id: i.id, email: i.email, roles: i.roles, invitedBy: i.invitedBy,
  createdAt: i.createdAt.toISOString(), sentAt: i.sentAt?.toISOString() ?? null, acceptedAt: i.acceptedAt?.toISOString() ?? null,
});
const roleParam = (r: string) => {
  const parsed = Role.safeParse(r);
  if (!parsed.success) throw notFound();
  return parsed.data;
};

@Controller("me")
export class MeController {
  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  private async view(a: Account): Promise<Me> {
    const [worlds, watching] = await Promise.all([this.repos.scopes.worldsOf(a.id), this.repos.scopes.watching(a.id)]);
    return { id: a.id, name: a.name, email: a.email, roles: a.roles, worlds: worlds.map((w) => ({ id: w.id, name: w.name, namingTheme: w.namingTheme, systemId: w.systemId })), watching };
  }

  @Get()
  me(@Req() req: unknown) {
    return this.view(signed(req).account);
  }

  @Put("name")
  async rename(@Req() req: unknown, @Body() body: unknown) {
    const { name } = Rename.parse(body);
    return this.view(await this.repos.accounts.rename(signed(req).account.id, name));
  }
}

@Controller("worlds")
export class WorldsController {
  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  @Post()
  @Needs({ roles: ["gm"], changes: true })
  async create(@Req() req: unknown, @Body() body: unknown) {
    const { name, namingTheme, systemId } = CreateWorld.parse(body);
    // W1 (GP1): on a shared system or one of their own; a call naming none (the old app's form, scripts) gets Turn of the Century.
    const system = await systemToPlay(this.repos, signed(req).account.id, systemId ?? TURN_OF_THE_CENTURY);
    const scope = await this.repos.scopes.createWorld(signed(req).account.id, name, namingTheme ?? null, system.id);
    const w = await this.repos.scopes.world(scope);
    return { id: w.id, name: w.name, namingTheme: w.namingTheme, systemId: w.systemId };
  }
}

@Controller("invitations")
@Needs({ roles: ["gm", "admin"] })
export class InvitationsController {
  constructor(
    @Inject(REPOS) private readonly repos: Repos,
    @Inject(MAILER) private readonly mailer: Mailer,
    @Inject(SETTINGS) private readonly settings: Settings,
  ) {}

  /** Makes the account and the invitation, then emails the link; if mail fails, it stays unsent for sharing by hand. */
  @Post()
  @Needs({ roles: ["gm", "admin"], changes: true })
  async invite(@Req() req: unknown, @Body() body: unknown) {
    const me = signed(req).account;
    const { name, email, roles } = CreateInvitation.parse(body);
    const inv = await this.repos.accounts.invite(me.id, email, roles, name);
    try {
      await this.mailer.send(invitationMail({ to: email, gmName: me.name ?? me.email, roles, link: `${this.settings.appBaseUrl}/` }));
      await this.repos.accounts.markSent(inv.id);
    } catch (e) {
      console.warn(`Invitation to ${email} not sent: ${e instanceof Error ? e.message : String(e)}`);
    }
    const now = (await this.repos.accounts.invitations()).find((i) => i.id === inv.id) ?? inv;
    return invitationView(now);
  }

  /** An admin revokes an invitation not yet accepted, with the account it made (Loren, 2026-12-11). */
  @Delete(":id")
  @HttpCode(204)
  @Needs({ roles: ["admin"], changes: true })
  revoke(@Param("id") id: string) {
    return this.repos.accounts.revokeInvitation(id as Invitation["id"]);
  }

  /** A GM sees the invitations they sent; an admin sees all. */
  @Get()
  async list(@Req() req: unknown) {
    const me = signed(req).account;
    const all = await this.repos.accounts.invitations();
    return all.filter((i) => has(me, "admin") || i.invitedBy === me.id).map(invitationView);
  }
}

@Controller("admin/users")
@Needs({ roles: ["gm", "admin"] })
export class UsersController {
  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  private async admins() {
    return (await this.repos.accounts.list()).filter((a) => has(a, "admin")).length;
  }

  @Get()
  async list(): Promise<Users> {
    const all = await this.repos.accounts.list();
    return { users: alphabetical(all, (a) => a.name ?? a.email).map(row), suggestSecondAdmin: suggestSecondAdmin(all.filter((a) => has(a, "admin")).length) };
  }

  @Put(":u/roles/:role")
  @Needs({ roles: ["gm", "admin"], changes: true })
  async grant(@Req() req: unknown, @Param("u") u: string, @Param("role") r: string) {
    const role = roleParam(r);
    const target = await this.repos.accounts.byId(u as UserId);
    if (!target) throw notFound("No such account.");
    const why = grantRefusal(signed(req).account, target, role);
    if (why) throw refused(why.reason, why.message);
    await this.repos.accounts.grant(target.id, role);
    return row((await this.repos.accounts.byId(target.id))!);
  }

  @Delete(":u/roles/:role")
  @Needs({ roles: ["gm", "admin"], changes: true })
  async revoke(@Req() req: unknown, @Param("u") u: string, @Param("role") r: string) {
    const role = roleParam(r);
    const target = await this.repos.accounts.byId(u as UserId);
    if (!target) throw notFound("No such account.");
    const why = revokeRefusal(signed(req).account, target, role, await this.admins());
    if (why) throw refused(why.reason, why.message);
    await this.repos.accounts.revoke(target.id, role);
    return row((await this.repos.accounts.byId(target.id))!);
  }
}

@Controller("worlds/:w/campaigns/:c/runs/:r/spectators")
export class SpectatorsController {
  constructor(
    @Inject(REPOS) private readonly repos: Repos, @Inject(RunsGateway) private readonly runs: RunsGateway,
    @Inject(MAILER) private readonly mailer: Mailer, @Inject(SETTINGS) private readonly settings: Settings,
  ) {}

  /**
   * F6a1b: the one invitation, to watch: by email, the account made first if it's new (as a spectator) or given the
   * spectator role, then let watch the run, with an email linking to it.
   */
  @Post("invite")
  @Needs({ changes: true })
  async invite(@Req() req: unknown, @Body() body: unknown): Promise<{ sent: boolean }> {
    const { scope, account: me } = signed(req) as { scope: RunScope; account: Account };
    const { email, name } = InviteWatcher.parse(body);
    let account = await this.repos.accounts.byEmail(email);
    let invitation: string | undefined;
    if (account?.removedAt) throw refused("removed", "That account has been removed.");
    if (!account) {
      const inv = await this.repos.accounts.invite(me.id, email, ["spectator"], name ?? null);
      invitation = inv.id;
      account = await this.repos.accounts.byId(inv.userId);
      if (!account) throw notFound();
    } else if (!account.roles.includes("spectator")) {
      await this.repos.accounts.grant(account.id, "spectator");
    }
    await this.admit(req, account.id);
    const [world, campaign, runName] = await Promise.all([this.repos.scopes.world(scope), this.repos.scopes.campaign(scope),
      this.repos.runs.current(scope).then((c) => c.state.name, () => "a run")]);
    try {
      await this.mailer.send(watchInvitationMail({
        to: account.email, gmName: me.name ?? me.email, runName, campaignName: campaign.name, worldName: world.name,
        link: `${this.settings.appBaseUrl.replace(/\/$/, "")}/play/${scope.worldId}/${scope.campaignId}/${scope.runId}`,
      }));
      if (invitation) await this.repos.accounts.markSent(invitation as never);
      return { sent: true };
    } catch (e) {
      console.warn(`Watch invitation to ${account.email} not sent: ${e instanceof Error ? e.message : String(e)}`);
      return { sent: false };
    }
  }

  @Get()
  async list(@Req() req: unknown) {
    return { userIds: await this.repos.scopes.spectators(signed(req).scope as RunScope) };
  }

  @Put(":u")
  @HttpCode(204)
  @Needs({ changes: true })
  async admit(@Req() req: unknown, @Param("u") u: string) {
    const { scope, account } = signed(req) as { scope: RunScope; account: Account };
    const already = (await this.repos.scopes.spectators(scope)).includes(u as UserId);
    await this.repos.scopes.admitSpectator(scope, u as UserId);
    if (!already) {
      // A run with no stream yet (made before G4) has no name to show; letting them watch still stands.
      const runName = await this.repos.runs.current(scope).then((c) => c.state.name, () => null);
      if (runName) this.runs.invited(u, { worldId: scope.worldId, campaignId: scope.campaignId, runId: scope.runId, runName, by: account.name ?? "Your GM" });
    }
  }

  @Delete(":u")
  @HttpCode(204)
  @Needs({ changes: true })
  dismiss(@Req() req: unknown, @Param("u") u: string) {
    return this.repos.scopes.removeSpectator(signed(req).scope as RunScope, u as UserId);
  }
}

export const G2_CONTROLLERS = [MeController, WorldsController, InvitationsController, UsersController, SpectatorsController];
