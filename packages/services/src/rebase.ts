/**
 * Updating a pin (F1; G0e API-10, G0b M10a): the three-way comparison behind the rebase preview. Pure: the stores
 * give each layer's contributions (AuthoringRepository.contents), this says what moving from one upstream version to
 * another would bring in, and which of those the downstream level has also changed (a conflict: its own value wins
 * until the choosing view exists, G0b question 9).
 */
import type { ArtifactId, VersionId } from "@wanderlust/domain";
import type { AuthoringRepository, LayerEntry, PublishedVersion } from "./authoring.ts";
import type { CampaignScope, RunScope, WorldScope } from "./scope.ts";
import type { ScopesRepository } from "./scopes.ts";
import { command, type RunsRepository } from "./runs.ts";
import { notFound, refused } from "./errors.ts";

export type Contents = Map<ArtifactId, LayerEntry>;
export type RebaseChange = { kind: string; id: ArtifactId; name: string; change: "added" | "changed" | "removed"; fields: string[] };
export type RebaseConflict = { kind: string; id: ArtifactId; name: string; reason: "changed-both" | "removed-upstream"; fields: string[] };
export type Comparison = { changes: RebaseChange[]; conflicts: RebaseConflict[] };

const GM = "gmFields.";
/** An entry's values by field, the GM-only fields under their own names, so one comparison covers both. */
const flat = (e: LayerEntry | undefined): Record<string, unknown> | undefined =>
  e && !e.removed ? { ...e.fields, ...Object.fromEntries(Object.entries(e.gmFields ?? {}).map(([k, v]) => [GM + k, v])) } : undefined;
const nameOf = (...xs: (Record<string, unknown> | undefined)[]) => {
  for (const x of xs) if (typeof x?.name === "string") return x.name;
  return "";
};
const differing = (a: Record<string, unknown>, b: Record<string, unknown>) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).sort();

/** A version folded with what's below it: the upper layer's contribution over the lower's, as the stores fold. */
export function stack(lower: Contents, upper: Contents): Contents {
  const out: Contents = new Map(lower);
  for (const [id, u] of upper) {
    const l = lower.get(id);
    out.set(id, u.removed || !l ? u : { kind: u.kind, removed: false, fields: { ...l.fields, ...u.fields },
      gmFields: l.gmFields || u.gmFields ? { ...(l.gmFields ?? {}), ...(u.gmFields ?? {}) } : null });
  }
  return out;
}

/**
 * Moving from `base` to `next` (upstream, each folded), under `own` (the downstream layer's contributions over the
 * upstream: a campaign's draft over its world, nothing yet for a run). Sorted by name, then id.
 */
export function compare(base: Contents, next: Contents, own: Contents): Comparison {
  const changes: RebaseChange[] = [];
  const conflicts: RebaseConflict[] = [];
  for (const id of new Set([...base.keys(), ...next.keys()])) {
    const a = flat(base.get(id));
    const b = flat(next.get(id));
    if (!a && !b) continue;
    const kind = (next.get(id) ?? base.get(id))!.kind;
    const name = nameOf(b, a);
    const mine = own.get(id);
    if (!a) {
      changes.push({ kind, id, name, change: "added", fields: [] });
    } else if (!b) {
      changes.push({ kind, id, name, change: "removed", fields: [] });
      if (mine) conflicts.push({ kind, id, name, reason: "removed-upstream", fields: [] });
    } else {
      const fields = differing(a, b);
      if (!fields.length) continue;
      changes.push({ kind, id, name, change: "changed", fields });
      const overlaid = mine && !mine.removed ? Object.keys(flat(mine) ?? {}) : [];
      const both = mine?.removed ? fields : fields.filter((f) => overlaid.includes(f));
      if (both.length) conflicts.push({ kind, id, name, reason: "changed-both", fields: both });
    }
  }
  const order = (x: { name: string; id: string }, y: { name: string; id: string }) => x.name.localeCompare(y.name) || x.id.localeCompare(y.id);
  return { changes: changes.sort(order), conflicts: conflicts.sort(order) };
}

const EMPTY: Contents = new Map();

/**
 * A campaign's preview: moving its world pin from `from` (none if it has none yet) to the world version `to`, under
 * the campaign's own draft. `campaign` must be the world GM's campaign scope (contents is theirs only).
 */
export async function campaignPreview(authoring: AuthoringRepository, campaign: CampaignScope, from: VersionId | null, to: VersionId): Promise<Comparison> {
  return compare(from ? await authoring.contents(campaign, from) : EMPTY, await authoring.contents(campaign, to), await authoring.contents(campaign, null));
}

/**
 * A run's preview: moving its campaign pin from one campaign version to another, each folded over the world version
 * it pinned (`worldVersions` maps the world's numbers to ids). Runs have no authoring of their own, so nothing
 * conflicts yet; play state that touches artifacts will be compared here when it exists.
 */
export async function runPreview(authoring: AuthoringRepository, campaign: CampaignScope, worldVersions: PublishedVersion[],
  from: PublishedVersion | null, to: PublishedVersion): Promise<Comparison> {
  const folded = async (v: PublishedVersion | null) => {
    if (!v) return EMPTY;
    const world = v.base === null ? undefined : worldVersions.find((w) => w.number === v.base);
    return stack(world ? await authoring.contents(campaign, world.id) : EMPTY, await authoring.contents(campaign, v.id));
  };
  return compare(await folded(from), await folded(to), EMPTY);
}

// ── the updates themselves (F1): the preview, then the move, all or nothing ──

type Deps = { authoring: AuthoringRepository; scopes: ScopesRepository; runs: RunsRepository };
const notNewer = () => refused("not-newer", "Pick a newer version than the one in use.");

/** What updating a campaign's world pin to world version `to` would do (from its pin now). */
export async function planCampaignRebase(d: Pick<Deps, "authoring" | "scopes">, campaign: CampaignScope, world: WorldScope, to: number) {
  const versions = await d.authoring.versions(world);
  const target = versions.find((v) => v.number === to);
  if (!target) throw notFound();
  const pinned = (await d.scopes.campaign(campaign)).pinnedWorldVersionId;
  const from = versions.find((v) => v.id === pinned) ?? null;
  const comparison = await campaignPreview(d.authoring, campaign, from?.id ?? null, target.id);
  return { from, target, comparison, newer: !from || target.number > from.number };
}

/** Moves the campaign's world pin to `to`, all or nothing; the campaign's own changes win every conflict. */
export async function rebaseCampaign(d: Pick<Deps, "authoring" | "scopes">, campaign: CampaignScope, world: WorldScope, to: number) {
  const plan = await planCampaignRebase(d, campaign, world, to);
  if (!plan.newer) throw notNewer();
  await d.authoring.pin(campaign, plan.target.id);
  return plan;
}

/** What updating a run's campaign pin to campaign version `to` would do (from its pin now). */
export async function planRunRebase(d: Pick<Deps, "authoring" | "scopes">, run: RunScope, campaign: CampaignScope, world: WorldScope, to: number) {
  const versions = await d.authoring.versions(campaign);
  const target = versions.find((v) => v.number === to);
  if (!target) throw notFound();
  const pinned = (await d.scopes.runs(campaign)).find((r) => r.id === run.runId)?.pinnedCampaignVersionId ?? null;
  const from = versions.find((v) => v.id === pinned) ?? null;
  const comparison = await runPreview(d.authoring, campaign, await d.authoring.versions(world), from, target);
  return { from, target, comparison, newer: !from || target.number > from.number };
}

/** Moves the run's campaign pin to `to`: a RunRebased event in its history (EV37), then the pin itself. */
export async function rebaseRun(d: Deps, run: RunScope, campaign: CampaignScope, world: WorldScope, to: number, key: string) {
  const plan = await planRunRebase(d, run, campaign, world, to);
  if (!plan.newer) throw notNewer();
  const appended = await command(d.runs, run, key, { type: "rebase", from: plan.from?.number ?? null, to, conflicts: plan.comparison.conflicts });
  await d.scopes.repin(run, plan.target.id);
  return { ...plan, appended };
}
