import { Inject, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { CampaignId, RunId, UserId, WorldId } from "@wanderlust/domain";
import { authoringRefusal, forbidden, has, refused, signIn, type Account, type RunScope, type Scope } from "@wanderlust/services";
import { NEED, type Need } from "./needs.ts";
import type { Verify } from "./tokens.ts";
import { REPOS, SETTINGS, VERIFY, type Repos, type Settings } from "../deps.ts";

/** What the guard leaves on the request for the handler: the signed-in account and, under /worlds/:w, the proved scope. */
export type Signed = { account: Account; scope?: Scope; actingAs: string | null };
export const signed = (req: unknown): Signed => (req as { signed: Signed }).signed;

/**
 * The one guard on every route (G0e API-6, API-7, API-8; docs/spec/g2-api.md): the token, the account (linking it on
 * first sign-in, refusing an email with no account, making the first admin), acting-as, the route's roles, and the
 * address proved with the caller's standing. Nothing reaches a handler unchecked.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(REPOS) private readonly repos: Repos,
    @Inject(VERIFY) private readonly verify: Verify,
    @Inject(SETTINGS) private readonly settings: Settings,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const need = this.reflector.getAllAndOverride<Need | undefined>(NEED, [ctx.getHandler(), ctx.getClass()]) ?? {};
    if (need.public) return true;
    const req = ctx.switchToHttp().getRequest<{ headers: Record<string, string | undefined>; params: Record<string, string>; signed?: Signed }>();

    const token = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? "")?.[1];
    if (!token) throw new UnauthorizedException();
    const claims = await this.verify(token).catch(() => {
      throw new UnauthorizedException();
    });
    const account = await signIn(this.repos.accounts, claims, this.settings.firstAdminEmail);

    const actingAs = req.headers["acting-as"]?.trim() || null;
    if (need.changes && actingAs) {
      const why = authoringRefusal({ as: "gm" }, actingAs)!;
      throw refused(why.reason, why.message);
    }
    if (need.roles && !need.roles.some((r) => has(account, r))) throw forbidden("You don't have the role for that.");

    let scope: Scope | undefined;
    const { w, c, r } = req.params ?? {};
    if (w) {
      const address = { worldId: w as WorldId, campaignId: c as CampaignId | undefined, runId: r as RunId | undefined };
      scope = need.as === "viewer"
        ? await proveViewer(this.repos, account.id, address as never)
        : await this.repos.scopes.prove(account.id, address as never, need.as ?? "gm");
    }
    req.signed = { account, scope, actingAs };
    return true;
  }
}

/** A run's GM, or else one of its admitted spectators (G4): the GM's answer if neither, so nothing more is confirmed. */
export async function proveViewer(repos: Repos, user: UserId, address: { worldId: WorldId; campaignId: CampaignId; runId: RunId }): Promise<RunScope> {
  try {
    return await repos.scopes.prove(user, address, "gm");
  } catch (asGm) {
    // F6b1: a player whose character is in the run watches it too (sees what's open to them).
    return repos.scopes.prove(user, address, "spectator").catch(() => repos.scopes.prove(user, address, "player")).catch(() => {
      throw asGm;
    });
  }
}
