import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Req } from "@nestjs/common";
import {
  ChangeProfession, ChangeRank, CreateProfession, CreateRank, IF_MATCH,
  type Profession, type ProfessionFields, type Rank, type RankFields, type ScopeRef,
} from "@wanderlust/contracts";
import type { ArtifactId } from "@wanderlust/domain";
import { afterRemoving, chainOrder, professionLine, rankLine, rankProblems, wouldLoop, type ChainLink } from "@wanderlust/engine/rankCard";
import {
  invalid, notFound,
  type AuthoringScope, type CampaignScope, type FoldedArtifact, type FoldedLink,
} from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { DRAFTS, REPOS, type Drafts, type Repos } from "./deps.ts";
import { capital, settleCopies } from "./f2c.items.ts";

/**
 * F2e's calls: professions and their ranks in a world's or a campaign's draft (packages/contracts/src/f2e.ts). A rank's
 * modifiers and its own copies of actions are fields; its profession, the ranks it follows and its starting items are
 * links (D14a), every one checked and read in the scope, so a campaign's own rank can follow a world rank and start
 * with the campaign's own items. Adding a next rank is creating a rank that follows it; moving a rank is changing what
 * it follows (or its profession, which takes it out of its old chain: its next ranks close the gap, as on removal).
 */

const STORED = ["name", "description", "modifiers", "actions"] as const;
type Link = { kind: string; to: ArtifactId };
type Seen = { items: Map<string, string>; ranks: FoldedArtifact<"rank">[] };

const pick = (links: FoldedLink[], kind: string) => links.filter((l) => l.kind === kind).map((l) => l.to as string);
const origin = (f: { overlaid: boolean; origin: string }) => (f.overlaid ? "changed-here" : f.origin === "campaign" ? "campaign" : "world") as Rank["origin"];

function rankFields(f: FoldedArtifact<"rank">, seen: Seen): RankFields {
  const visible = new Set(seen.ranks.map((r) => r.id as string));
  const raw = f.fields as Record<string, unknown>;
  return {
    name: f.fields.name, description: (raw.description as string | undefined) ?? "",
    profession: pick(f.links, "profession")[0] ?? "",
    follows: pick(f.links, "follows").filter((id) => visible.has(id)),
    modifiers: (raw.modifiers as RankFields["modifiers"] | undefined) ?? [],
    startsWith: pick(f.links, "starts-with").filter((id) => seen.items.has(id)),
    actions: (raw.actions as RankFields["actions"] | undefined) ?? [],
  };
}

const rankView = (f: FoldedArtifact<"rank">, seen: Seen): Rank => {
  const fields = rankFields(f, seen);
  return {
    id: f.id, fields, revision: f.base, origin: origin(f),
    card: rankLine({ modifiers: fields.modifiers, items: fields.startsWith.map((id) => seen.items.get(id)!), actions: fields.actions }),
  };
};

const chainOf = (ranks: FoldedArtifact<"rank">[], profession?: string): (ChainLink & { name: string })[] =>
  ranks
    .filter((r) => profession === undefined || pick(r.links, "profession")[0] === profession)
    .map((r) => ({ id: r.id as string, follows: pick(r.links, "follows"), name: r.fields.name }));

const professionView = (f: FoldedArtifact<"profession">, seen: Seen): Profession => {
  const raw = f.fields as Record<string, unknown>;
  const fields: ProfessionFields = { name: f.fields.name, description: (raw.description as string | undefined) ?? "" };
  return { id: f.id, fields, revision: f.base, origin: origin(f), card: professionLine(chainOrder(chainOf(seen.ranks, f.id)).map((r) => r.name)) };
};

const linksOf = (f: RankFields): Link[] => [
  { kind: "profession", to: f.profession as ArtifactId },
  ...f.follows.map((to) => ({ kind: "follows", to: to as ArtifactId })),
  ...f.startsWith.map((to) => ({ kind: "starts-with", to: to as ArtifactId })),
];

const ifMatch = (req: unknown): number => {
  const raw = ((req as { headers: Record<string, string | undefined> }).headers[IF_MATCH] ?? "").replace(/"/g, "").trim();
  if (!/^\d+$/.test(raw)) throw invalid("Name the revision you changed in If-Match.");
  return Number(raw);
};
const ref = (s: AuthoringScope): ScopeRef => ({ worldId: s.worldId, campaignId: s.level === "campaign" ? s.campaignId : null });

class ProfessionsRoutes {
  constructor(protected readonly repos: Repos, protected readonly drafts: Drafts) {}
  protected scope = (req: unknown) => signed(req).scope as AuthoringScope;
  protected announce(s: AuthoringScope, kind: "profession" | "rank", id: string, revision: number, removed = false) {
    this.drafts.changed({ ref: { scope: ref(s), kind, id, revision }, removed });
  }
  protected async seen(s: AuthoringScope): Promise<Seen> {
    const items = new Map((await this.repos.authoring.list(s, "item")).map((i) => [i.id as string, i.fields.name]));
    return { items, ranks: await this.repos.authoring.list(s, "rank") };
  }

  /** The rank as it may be kept: its copies settled; throws `invalid` naming each problem. */
  protected async check(s: AuthoringScope, id: string | null, f: RankFields, was: RankFields | null, seen: Seen) {
    const problems = rankProblems(f);
    const copies = await settleCopies(this.repos, s, { effects: [], actions: f.actions }, was ? { effects: [], actions: was.actions } : null, "rank");
    problems.push(...copies.problems);
    if (!(await this.repos.authoring.get(s, "profession", f.profession as ArtifactId))) problems.push("there's no such profession here");
    const ranks = new Set(seen.ranks.map((r) => r.id as string));
    if (f.follows.some((r) => !ranks.has(r))) problems.push("there's no such rank here for it to follow");
    else if (id && wouldLoop(id, f.follows, chainOf(seen.ranks))) problems.push("a rank can't follow itself or a rank that comes after it");
    if (f.startsWith.some((i) => !seen.items.has(i))) problems.push("there's no such item here for it to start with");
    if (problems.length) throw invalid(problems.map((p) => `${capital(p)}.`).join(" "));
    return { ...f, actions: copies.actions };
  }

  /** The ranks that followed `id` follow what it followed instead (it's leaving its chain). */
  protected async closeGap(s: AuthoringScope, id: string, seen: Seen) {
    for (const next of afterRemoving(id, chainOf(seen.ranks))) {
      const r = seen.ranks.find((x) => x.id === next.id)!;
      const kept = r.links.filter((l) => l.kind !== "follows").map((l) => ({ kind: l.kind, to: l.to as ArtifactId }));
      const revised = await this.repos.authoring.revise(s, "rank", r.id, r.base, { links: [...kept, ...next.follows.map((to) => ({ kind: "follows", to: to as ArtifactId }))] });
      this.announce(s, "rank", revised.id, revised.base);
    }
  }

  @Get("professions")
  async listProfessions(@Req() req: unknown) {
    const s = this.scope(req);
    const seen = await this.seen(s);
    return (await this.repos.authoring.list(s, "profession")).map((f) => professionView(f, seen));
  }

  @Get("professions/:id")
  async getProfession(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const f = await this.repos.authoring.get(s, "profession", id as ArtifactId);
    if (!f) throw notFound();
    return professionView(f, await this.seen(s));
  }

  /** A new profession, with its starting rank. */
  @Post("professions")
  @Needs({ changes: true })
  async createProfession(@Req() req: unknown, @Body() body: unknown) {
    const s = this.scope(req);
    const { fields, firstRank } = CreateProfession.parse(body);
    const p = await this.repos.authoring.create(s, { kind: "profession", fields: fields as never });
    this.announce(s, "profession", p.id, p.base);
    const r = await this.repos.authoring.create(s, { kind: "rank", fields: { name: firstRank, description: "", modifiers: [], actions: [] } as never, links: [{ kind: "profession", to: p.id }] });
    this.announce(s, "rank", r.id, r.base);
    return professionView(p, await this.seen(s));
  }

  @Patch("professions/:id")
  @Needs({ changes: true })
  async changeProfession(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const { fields } = ChangeProfession.parse(body);
    const s = this.scope(req);
    const revised = await this.repos.authoring.revise(s, "profession", id as ArtifactId, ifMatch(req), { fields: fields as never });
    this.announce(s, "profession", revised.id, revised.base);
    return professionView(revised, await this.seen(s));
  }

  @Delete("professions/:id")
  @HttpCode(204)
  @Needs({ changes: true })
  async removeProfession(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const base = ifMatch(req);
    const f = await this.repos.authoring.get(s, "profession", id as ArtifactId);
    if (!f) throw notFound();
    const ranks = chainOrder(chainOf((await this.seen(s)).ranks, id));
    if (ranks.length) throw invalid(`${f.fields.name} still has ranks (${ranks.map((r) => r.name).join(", ")}): move or remove them first.`);
    await this.repos.authoring.remove(s, "profession", id as ArtifactId, base);
    this.announce(s, "profession", id, base + 1, true);
  }

  @Get("ranks")
  async listRanks(@Req() req: unknown) {
    const s = this.scope(req);
    const seen = await this.seen(s);
    return seen.ranks.map((f) => rankView(f, seen));
  }

  @Get("ranks/:id")
  async getRank(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const f = await this.repos.authoring.get(s, "rank", id as ArtifactId);
    if (!f) throw notFound();
    return rankView(f, await this.seen(s));
  }

  /** A new rank; following a rank, it's that rank's next rank. */
  @Post("ranks")
  @Needs({ changes: true })
  async createRank(@Req() req: unknown, @Body() body: unknown) {
    const s = this.scope(req);
    const seen = await this.seen(s);
    const f = await this.check(s, null, CreateRank.parse(body).fields, null, seen);
    const stored = Object.fromEntries(STORED.map((k) => [k, f[k]]));
    const made = await this.repos.authoring.create(s, { kind: "rank", fields: stored as never, links: linksOf(f) });
    this.announce(s, "rank", made.id, made.base);
    return rankView(made, await this.seen(s));
  }

  /** A change; changing what it follows moves it, and changing its profession takes it out of its old chain. */
  @Patch("ranks/:id")
  @Needs({ changes: true })
  async changeRank(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const { fields: changes } = ChangeRank.parse(body);
    const s = this.scope(req);
    const seen = await this.seen(s);
    const current = seen.ranks.find((r) => r.id === id);
    if (!current) throw notFound();
    const was = rankFields(current, seen);
    const f = await this.check(s, id, { ...was, ...changes }, was, seen);
    const fields = Object.fromEntries(STORED.filter((k) => k in changes).map((k) => [k, f[k]]));
    const touchesLinks = ["profession", "follows", "startsWith"].some((k) => k in changes);
    const revised = await this.repos.authoring.revise(s, "rank", id as ArtifactId, ifMatch(req), { fields: fields as never, ...(touchesLinks ? { links: linksOf(f) } : {}) });
    this.announce(s, "rank", revised.id, revised.base);
    if (f.profession !== was.profession) await this.closeGap(s, id, seen);
    return rankView(revised, await this.seen(s));
  }

  /** Removing a rank keeps the chain: its next ranks follow what it followed (or start the profession). */
  @Delete("ranks/:id")
  @HttpCode(204)
  @Needs({ changes: true })
  async removeRank(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const base = ifMatch(req);
    const seen = await this.seen(s);
    if (!seen.ranks.some((r) => r.id === id)) throw notFound();
    await this.repos.authoring.remove(s, "rank", id as ArtifactId, base);
    this.announce(s, "rank", id, base + 1, true);
    await this.closeGap(s, id, seen);
  }
}

@Controller("worlds/:w")
export class WorldProfessionsController extends ProfessionsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

@Controller("worlds/:w/campaigns/:c")
export class CampaignProfessionsController extends ProfessionsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }

  /** Back to the world's profession: the campaign's change to it is dropped. */
  @Delete("professions/:id/overlay")
  @Needs({ changes: true })
  async revertProfession(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const back = await this.repos.authoring.revert(s as CampaignScope, "profession", id as ArtifactId, ifMatch(req));
    this.announce(s, "profession", back.id, back.base);
    return professionView(back, await this.seen(s));
  }

  /** Back to the world's rank: the campaign's change to it, fields and links, is dropped. */
  @Delete("ranks/:id/overlay")
  @Needs({ changes: true })
  async revertRank(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const back = await this.repos.authoring.revert(s as CampaignScope, "rank", id as ArtifactId, ifMatch(req));
    this.announce(s, "rank", back.id, back.base);
    return rankView(back, await this.seen(s));
  }
}

/** F3d1: read as a run sees it (its pinned campaign version), for its characters; the store refuses writes here. */
@Controller("worlds/:w/campaigns/:c/runs/:r")
export class RunProfessionsController extends ProfessionsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

export const F2E_CONTROLLERS = [WorldProfessionsController, CampaignProfessionsController, RunProfessionsController];
