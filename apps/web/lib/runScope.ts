/**
 * A run's scope at the boundary (P5b-7d-0; docs/work-areas.md, "Storage and scope rules"): built from a page's address,
 * or checked again when a server action receives it bound by its page. Never defaulted.
 */
import type { CampaignId, RunId, WorldId } from "@tew/domain";
import type { CampaignScope, RunScope } from "@tew/services/scope";
import { notFound } from "next/navigation";
import { requireGm, requireUser } from "@/lib/auth";
import { services } from "@/lib/services";
import type { Where } from "@/lib/where";

/** The run a world, campaign and run id name, if they belong together (the run in that campaign, the campaign in that world). */
function runScopeFrom(world: unknown, campaign: unknown, run: unknown): RunScope | undefined {
  const [w, c, r] = [world, campaign, run].map((x) => (typeof x === "number" ? x : /^\d+$/.test(String(x)) ? Number(x) : NaN));
  const found = services.worlds.run(r), inCampaign = services.worlds.campaign(c);
  if (!found || !inCampaign || found.campaignId !== c || inCampaign.worldId !== w) return undefined;
  return { worldId: w as WorldId, campaignId: c as CampaignId, runId: r as RunId };
}

/**
 * A run page's scope, from its address (docs/work-areas.md, "Storage and scope rules"): the run, checked against
 * storage; an address naming a run that isn't there (or isn't in that campaign and world) is a 404.
 */
export function runScopeOf(p: Where): RunScope {
  return runScopeFrom(p.world, p.campaign, p.run) ?? notFound();
}

/**
 * In a server action: a run's scope its page bound into it, checked again (a bound argument travels through the
 * browser, so it could have been changed): someone signed in, and a run that is in that campaign and world. Who may
 * act in which run is P5b-9's.
 */
export async function checkRunScope(scope: RunScope): Promise<RunScope> {
  const ok = scope && typeof scope === "object" ? runScopeFrom(scope.worldId, scope.campaignId, scope.runId) : undefined;
  if (!ok) throw new Error("No such run");
  await requireUser();
  return ok;
}

/** The campaign a world and campaign id name, if it's in that world. */
function campaignScopeFrom(world: unknown, campaign: unknown): CampaignScope | undefined {
  const [w, c] = [world, campaign].map((x) => (typeof x === "number" ? x : /^\d+$/.test(String(x)) ? Number(x) : NaN));
  const found = services.worlds.campaign(c);
  return found && found.worldId === w ? { worldId: w as WorldId, campaignId: c as CampaignId } : undefined;
}

/** A campaign page's scope, from its address (else 404). */
export function campaignScopeOf(p: Where): CampaignScope {
  return campaignScopeFrom(p.world, p.campaign) ?? notFound();
}

/** In a server action: a campaign's scope its page bound into it, checked again, by a GM. */
export async function checkCampaignScope(scope: CampaignScope): Promise<CampaignScope> {
  const ok = scope && typeof scope === "object" ? campaignScopeFrom(scope.worldId, scope.campaignId) : undefined;
  if (!ok) throw new Error("No such campaign");
  await requireGm();
  return ok;
}
