import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Req } from "@nestjs/common";
import {
  BreakStructure, ChangeStructure, CreateStructure, IF_MATCH, STRUCTURE_DEFAULTS, kindFlags, type StructureFlags,
  type BrokenStructure, type ScopeRef, type Structure, type StructureFields,
} from "@wanderlust/contracts";
import type { ArtifactId } from "@wanderlust/domain";
import { breakLine, breakPoint } from "@wanderlust/engine/structureLines";
import { invalid, notFound, type AuthoringScope, type CampaignScope, type FoldedArtifact, type FoldedLink } from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { DRAFTS, REPOS, type Drafts, type Repos } from "./deps.ts";

/**
 * F4b's calls: a level's structures (walls, doors, windows, level links) in a world's or a campaign's draft, read in a
 * run as its campaign version has them (packages/contracts/src/f4b.ts, docs/spec/f4-tasks.md). The level a structure
 * is on and the level a link leads to are links ("level", "leads-to"); a link leads to another level of the same
 * location, and answers whether that level has a link back. A line breaks in two at a point on it.
 */

const STORED = ["kind", "a", "b", "name", "open", "locked", "lockDc", "blocksMovement", "blocksSight", "blocksLight", "opens"] as const;
const pick = (links: FoldedLink[], kind: string) => links.filter((l) => l.kind === kind).map((l) => l.to as string);
const origin = (f: { overlaid: boolean; origin: string }) => (f.overlaid ? "changed-here" : f.origin === "campaign" ? "campaign" : "world") as Structure["origin"];
const ifMatch = (req: unknown): number => {
  const raw = ((req as { headers: Record<string, string | undefined> }).headers[IF_MATCH] ?? "").replace(/"/g, "").trim();
  if (!/^\d+$/.test(raw)) throw invalid("Name the revision you changed in If-Match.");
  return Number(raw);
};
const ref = (s: AuthoringScope): ScopeRef => ({ worldId: s.worldId, campaignId: s.level === "campaign" ? s.campaignId : null });
const WHAT: Record<StructureFields["kind"], string> = { wall: "wall", door: "door", window: "window", link: "level link" };

/** F4b2: a stored piece's flags, those it has none of read from its kind (kindFlags). */
export function flagsOf(raw: Record<string, unknown>, kind: StructureFields["kind"]): StructureFlags {
  const start = kindFlags(kind);
  const one = (k: keyof StructureFlags) => (typeof raw[k] === "boolean" ? (raw[k] as boolean) : start[k]);
  return { blocksMovement: one("blocksMovement"), blocksSight: one("blocksSight"), blocksLight: one("blocksLight"), opens: one("opens") };
}

export function structureFields(f: FoldedArtifact<"structure">): StructureFields {
  const raw = f.fields as Record<string, unknown>;
  const or = <K extends keyof typeof STRUCTURE_DEFAULTS>(k: K) => (raw[k] ?? STRUCTURE_DEFAULTS[k]) as StructureFields[K];
  return {
    kind: f.fields.kind, level: pick(f.links, "level")[0] ?? "", a: f.fields.a, b: f.fields.b,
    name: or("name"), open: or("open"), locked: or("locked"), lockDc: or("lockDc"), leadsTo: pick(f.links, "leads-to")[0] ?? null,
    // F4b2: a piece saved before its flags were stored reads as its kind always behaved (the read is the migration).
    ...flagsOf(raw, f.fields.kind),
  };
}
const linksOf = (f: StructureFields) => [
  { kind: "level", to: f.level as ArtifactId },
  ...(f.kind === "link" && f.leadsTo ? [{ kind: "leads-to", to: f.leadsTo as ArtifactId }] : []),
];

class StructuresRoutes {
  constructor(protected readonly repos: Repos, protected readonly drafts: Drafts) {}
  protected scope = (req: unknown) => signed(req).scope as AuthoringScope;
  protected announce(s: AuthoringScope, id: string, revision: number, removed = false) {
    this.drafts.changed({ ref: { scope: ref(s), kind: "structure", id, revision }, removed });
  }
  protected async all(s: AuthoringScope) {
    return (await this.repos.authoring.list(s, "structure")).map((f) => ({ f, fields: structureFields(f) }));
  }
  protected async views(s: AuthoringScope, which: FoldedArtifact<"structure">[]): Promise<Structure[]> {
    const levels = new Map((await this.repos.authoring.list(s, "level")).map((l) => [l.id as string, String(l.fields.name)]));
    const links = (await this.all(s)).filter((x) => x.fields.kind === "link");
    return which.map((f) => {
      const fields = structureFields(f);
      const linkBack = !!fields.leadsTo && links.some((x) => x.fields.level === fields.leadsTo && x.fields.leadsTo === fields.level);
      return { id: f.id, fields, revision: f.base, origin: origin(f), leadsToName: fields.leadsTo ? levels.get(fields.leadsTo) ?? null : null, linkBack };
    });
  }
  protected async view(s: AuthoringScope, f: FoldedArtifact<"structure">) {
    return (await this.views(s, [f]))[0]!;
  }

  /** The structure as it may be kept; throws `invalid` naming each problem. */
  protected async check(s: AuthoringScope, f: StructureFields) {
    const level = await this.repos.authoring.get(s, "level", f.level as ArtifactId);
    if (!level) throw invalid("There's no such level here.");
    if (f.a.x === f.b.x && f.a.y === f.b.y) throw invalid(`A ${WHAT[f.kind]} needs two different ends.`);
    if (f.kind === "link" && f.leadsTo) {
      const to = await this.repos.authoring.get(s, "level", f.leadsTo as ArtifactId);
      if (!to || f.leadsTo === f.level || pick(to.links, "location")[0] !== pick(level.links, "location")[0])
        throw invalid("A level link leads to another level of the same location.");
    }
  }

  @Get("levels/:id/structures")
  async list(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    if (!(await this.repos.authoring.get(s, "level", id as ArtifactId))) throw notFound();
    return this.views(s, (await this.all(s)).filter((x) => x.fields.level === id).map((x) => x.f));
  }

  @Get("structures/:id")
  async get(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const f = await this.repos.authoring.get(s, "structure", id as ArtifactId);
    if (!f) throw notFound();
    return this.view(s, f);
  }

  @Post("structures")
  @Needs({ changes: true })
  async create(@Req() req: unknown, @Body() body: unknown) {
    const s = this.scope(req);
    const { fields: given } = CreateStructure.parse(body);
    const f: StructureFields = { ...STRUCTURE_DEFAULTS, ...kindFlags(given.kind), ...given };
    await this.check(s, f);
    const made = await this.repos.authoring.create(s, { kind: "structure", fields: Object.fromEntries(STORED.map((k) => [k, f[k]])) as never, links: linksOf(f) });
    this.announce(s, made.id, made.base);
    return this.view(s, made);
  }

  /** A change: its ends, a door's state and name, where a link leads. */
  @Patch("structures/:id")
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const { fields: changes } = ChangeStructure.parse(body);
    const s = this.scope(req);
    const current = await this.repos.authoring.get(s, "structure", id as ArtifactId);
    if (!current) throw notFound();
    const f = { ...structureFields(current), ...changes };
    await this.check(s, f);
    const revised = await this.repos.authoring.revise(s, "structure", id as ArtifactId, ifMatch(req), {
      fields: Object.fromEntries(STORED.filter((k) => k in changes).map((k) => [k, f[k]])) as never,
      ...("leadsTo" in changes ? { links: linksOf(f) } : {}),
    });
    this.announce(s, revised.id, revised.base);
    return this.view(s, revised);
  }

  /** Breaks a line in two at the point on it nearest `at`: it keeps the first part, a new piece of its kind the rest. */
  @Post("structures/:id/break")
  @Needs({ changes: true })
  async break(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<BrokenStructure> {
    const { at } = BreakStructure.parse(body);
    const s = this.scope(req);
    const current = await this.repos.authoring.get(s, "structure", id as ArtifactId);
    if (!current) throw notFound();
    const f = structureFields(current);
    if (f.kind === "link") throw invalid("A level link is an area: it doesn't break.");
    const point = breakPoint(f, at);
    if (!point) throw invalid("Break a line somewhere along it, not at an end.");
    const [first, rest] = breakLine(f, point);
    const kept = await this.repos.authoring.revise(s, "structure", id as ArtifactId, ifMatch(req), { fields: { b: first.b } as never });
    const restFields: StructureFields = { ...f, ...rest, name: "" };
    const made = await this.repos.authoring.create(s, { kind: "structure", fields: Object.fromEntries(STORED.map((k) => [k, restFields[k]])) as never, links: linksOf(restFields) });
    this.announce(s, kept.id, kept.base);
    this.announce(s, made.id, made.base);
    const [k, m] = await this.views(s, [kept, made]);
    return { kept: k!, made: m! };
  }

  @Delete("structures/:id")
  @HttpCode(204)
  @Needs({ changes: true })
  async remove(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const base = ifMatch(req);
    if (!(await this.repos.authoring.get(s, "structure", id as ArtifactId))) throw notFound();
    await this.repos.authoring.remove(s, "structure", id as ArtifactId, base);
    this.announce(s, id, base + 1, true);
  }

  /** Every structure on a level goes. */
  @Delete("levels/:id/structures")
  @HttpCode(204)
  @Needs({ changes: true })
  async removeAll(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    if (!(await this.repos.authoring.get(s, "level", id as ArtifactId))) throw notFound();
    for (const { f } of (await this.all(s)).filter((x) => x.fields.level === id)) {
      await this.repos.authoring.remove(s, "structure", f.id, f.base);
      this.announce(s, f.id, f.base + 1, true);
    }
  }
}

/** Why a level can't go yet: structures on it, or links on other levels leading to it (F4b). */
export async function levelInUse(repos: Repos, s: AuthoringScope, levelId: string): Promise<string | null> {
  const all = (await repos.authoring.list(s, "structure")).map(structureFields);
  const on = all.filter((x) => x.level === levelId).length;
  if (on) return `it still has ${on === 1 ? "a wall, door, window or level link on it: remove it first" : `${on} walls, doors, windows or level links on it: remove them first ("Remove all" on the level)`}`;
  const leading = all.filter((x) => x.kind === "link" && x.leadsTo === levelId && x.level !== levelId).length;
  if (leading) return `${leading === 1 ? "a level link leads" : `${leading} level links lead`} to it from other levels: remove or change ${leading === 1 ? "it" : "them"} first`;
  return null;
}

@Controller("worlds/:w")
export class WorldStructuresController extends StructuresRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

@Controller("worlds/:w/campaigns/:c")
export class CampaignStructuresController extends StructuresRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }

  /** Back to the world's structure: the campaign's change to it is dropped. */
  @Delete("structures/:id/overlay")
  @Needs({ changes: true })
  async revert(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const back = await this.repos.authoring.revert(s as CampaignScope, "structure", id as ArtifactId, ifMatch(req));
    this.announce(s, back.id, back.base);
    return this.view(s, back);
  }
}

/** Read as a run sees it (its pinned campaign version); the store refuses writes here. */
@Controller("worlds/:w/campaigns/:c/runs/:r")
export class RunStructuresController extends StructuresRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

export const F4B_CONTROLLERS = [WorldStructuresController, CampaignStructuresController, RunStructuresController];
