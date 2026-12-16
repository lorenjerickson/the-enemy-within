import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Req } from "@nestjs/common";
import {
  ChangeItem, CreateCampaign, CreateItem, IF_MATCH, PublishVersion,
  type CampaignCard, type Item, type ItemFields, type ScopeRef, type Version,
} from "@wanderlust/contracts";
import type { ArtifactId } from "@wanderlust/domain";
import {
  getMedia, invalid, notFound, refused,
  type AuthoringScope, type CampaignScope, type CampaignSummary, type FoldedArtifact, type PublishedVersion, type WorldScope,
} from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { DRAFTS, REPOS, type Drafts, type Repos } from "./deps.ts";
import { cardOf, gearChanges, gearOf, settleGear } from "./f2c.items.ts";

/**
 * The G3 calls (packages/contracts/src/g3.ts): items in a world's or a campaign's draft, versions and campaign pins.
 * Every address is proved for its owning GM by the guard; every change is refused while acting as a character, and is
 * announced to the scope's drafts room once committed.
 */

/** Items made before G3's fields (G1's) read with plain defaults, so every answer matches the contract. */
const itemFields = (f: Record<string, unknown>): Omit<ItemFields, "image"> => ({
  name: String(f.name),
  type: (f.type as ItemFields["type"]) ?? "utility",
  description: (f.description as string) ?? "",
  ...(typeof f.weight === "number" ? { weight: f.weight } : {}),
  value: (f.value as number) ?? 0,
  rarity: (f.rarity as ItemFields["rarity"]) ?? "mundane",
  quality: (f.quality as ItemFields["quality"]) ?? "common",
  ...gearOf(f),
});
/** F5c: the discovery that reveals its effects, only on an item that has one. */
const secretOf = (f: FoldedArtifact<"item">) => {
  const to = f.links.find((l) => l.kind === "effects-revealed-by")?.to;
  return to ? { effectsRevealedBy: to } : {};
};
export const itemView = (f: FoldedArtifact<"item">): Item => ({
  id: f.id,
  fields: { ...itemFields(f.fields), image: f.links.find((l) => l.kind === "image")?.to ?? null, ...secretOf(f) },
  revision: f.base,
  origin: f.overlaid ? "changed-here" : f.origin === "campaign" ? "campaign" : "world",
  card: cardOf(f.fields),
});
const versionView = (v: PublishedVersion): Version => ({ id: v.id, number: v.number, publishedAt: v.publishedAt.toISOString(), note: v.note });

/** `If-Match: 3` (or `"3"`): the revision a change was based on (API-9). */
const ifMatch = (req: unknown): number => {
  const raw = ((req as { headers: Record<string, string | undefined> }).headers[IF_MATCH] ?? "").replace(/"/g, "").trim();
  if (!/^\d+$/.test(raw)) throw invalid("Name the revision you changed in If-Match.");
  return Number(raw);
};
/**
 * An item's picture is its link of kind "image" to a media asset (D14a), never a field: a picture given must be an
 * image in the library. Gives the fields without it, and the links to write (undefined: leave them as they are).
 */
async function pictureOf(repos: Repos, s: AuthoringScope, fields: Partial<ItemFields>, current?: FoldedArtifact<"item">) {
  const { image, effectsRevealedBy, ...rest } = fields;
  if (image === undefined && effectsRevealedBy === undefined) return { fields: rest, links: undefined };
  if (image) {
    const m = await getMedia(repos.authoring, repos.media, s as WorldScope, image as ArtifactId);
    if (!m || m.kind !== "image") throw invalid("That picture isn't an image in the world's media.");
  }
  /** F5c (decision 11): the discovery that reveals its effects, a link to a discovery here. */
  if (effectsRevealedBy && !(await repos.authoring.get(s, "discovery", effectsRevealedBy as ArtifactId)))
    throw invalid("There's no such discovery here to reveal its effects.");
  const kept = (kind: string, given: string | null | undefined) =>
    given === undefined ? (current?.links ?? []).filter((l) => l.kind === kind).map((l) => ({ kind, to: l.to })) : given ? [{ kind, to: given as ArtifactId }] : [];
  const others = (current?.links ?? []).filter((l) => l.kind !== "image" && l.kind !== "effects-revealed-by").map((l) => ({ kind: l.kind, to: l.to, attrs: l.attrs ?? undefined, gmOnly: l.gmOnly }));
  return { fields: rest, links: [...others, ...kept("image", image), ...kept("effects-revealed-by", effectsRevealedBy)] };
}

const ref = (s: AuthoringScope): ScopeRef => ({ worldId: s.worldId, campaignId: s.level === "campaign" ? s.campaignId : null });

class ItemsRoutes {
  constructor(protected readonly repos: Repos, protected readonly drafts: Drafts) {}
  protected scope = (req: unknown) => signed(req).scope as AuthoringScope;
  protected announce(s: AuthoringScope, id: string, revision: number, removed = false) {
    this.drafts.changed({ ref: { scope: ref(s), kind: "item", id, revision }, removed });
  }

  @Get("items")
  async list(@Req() req: unknown) {
    return (await this.repos.authoring.list(this.scope(req), "item")).map(itemView);
  }

  @Get("items/:id")
  async get(@Req() req: unknown, @Param("id") id: string) {
    const f = await this.repos.authoring.get(this.scope(req), "item", id as ArtifactId);
    if (!f) throw notFound();
    return itemView(f);
  }

  @Post("items")
  @Needs({ changes: true })
  async create(@Req() req: unknown, @Body() body: unknown) {
    const { fields } = CreateItem.parse(body);
    const s = this.scope(req);
    const gear = await settleGear(this.repos, s, fields, null);
    const p = await pictureOf(this.repos, s, { ...fields, ...gear });
    const made = itemView(await this.repos.authoring.create(s, { kind: "item", fields: p.fields as ItemFields, links: p.links }));
    this.announce(s, made.id, made.revision);
    return made;
  }

  @Patch("items/:id")
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const { fields } = ChangeItem.parse(body);
    const s = this.scope(req);
    const current = await this.repos.authoring.get(s, "item", id as ArtifactId);
    if (!current) throw notFound();
    const gear = await gearChanges(this.repos, s, current.fields, fields);
    const p = await pictureOf(this.repos, s, { ...fields, ...gear }, current);
    const changed = itemView(await this.repos.authoring.revise(s, "item", id as ArtifactId, ifMatch(req), { fields: p.fields, ...(p.links ? { links: p.links } : {}) }));
    this.announce(s, changed.id, changed.revision);
    return changed;
  }

  @Delete("items/:id")
  @HttpCode(204)
  @Needs({ changes: true })
  async remove(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const base = ifMatch(req);
    await this.repos.authoring.remove(s, "item", id as ArtifactId, base);
    this.announce(s, id, base + 1, true);
  }
}

@Controller("worlds/:w")
export class WorldItemsController extends ItemsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }

  @Post("versions")
  @Needs({ changes: true })
  async publish(@Req() req: unknown, @Body() body: unknown) {
    const { note } = PublishVersion.parse(body ?? {});
    return versionView(await this.repos.authoring.publish(signed(req).scope as WorldScope, note ?? null));
  }

  @Get("versions")
  async versions(@Req() req: unknown) {
    return (await this.repos.authoring.versions(signed(req).scope as WorldScope)).map(versionView);
  }
}

@Controller("worlds/:w/campaigns/:c")
export class CampaignItemsController extends ItemsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }

  /** Removes the campaign's change to a world item: it reads as the world's again. */
  @Delete("items/:id/overlay")
  @Needs({ changes: true })
  async revert(@Req() req: unknown, @Param("id") id: string) {
    const s = signed(req).scope as CampaignScope;
    const back = itemView(await this.repos.authoring.revert(s, "item", id as ArtifactId, ifMatch(req)));
    this.announce(s, back.id, back.revision);
    return back;
  }

  /** Moves the campaign's pin to the world's latest version (the rebase preview comes with F1). */
  @Post("pin")
  @Needs({ changes: true })
  async updateToLatest(@Req() req: unknown) {
    const s = signed(req).scope as CampaignScope;
    const world = await this.repos.scopes.prove(s.userId, { worldId: s.worldId }, "gm") as WorldScope;
    const [latest] = await this.repos.authoring.versions(world);
    if (!latest) throw refused("nothing-published", "The world has no published version yet.");
    await this.repos.authoring.pin(s, latest.id);
    return card(await this.repos.scopes.campaign(s), latest.number);
  }
}

/** A campaign's card; also answers G2's campaign summary (its pinned version's id rides along). */
const card = (c: CampaignSummary, latest: number | null): CampaignCard & { pinnedWorldVersionId: string | null } => ({
  id: c.id, name: c.name, pinnedVersion: c.pinnedWorldVersionNumber, latestVersion: latest, pinnedWorldVersionId: c.pinnedWorldVersionId,
});

@Controller("worlds/:w/campaigns")
export class CampaignsController {
  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  private latest = async (s: WorldScope) => (await this.repos.authoring.versions(s))[0]?.number ?? null;

  @Get()
  async list(@Req() req: unknown) {
    const s = signed(req).scope as WorldScope;
    const latest = await this.latest(s);
    return (await this.repos.scopes.campaigns(s)).map((c) => card(c, latest));
  }

  @Post()
  @Needs({ changes: true })
  async create(@Req() req: unknown, @Body() body: unknown) {
    const s = signed(req).scope as WorldScope;
    const { name } = CreateCampaign.parse(body);
    const made = await this.repos.scopes.createCampaign(s, name);
    return card(await this.repos.scopes.campaign(made), await this.latest(s));
  }
}

/** F3d1: read as a run sees it (its pinned campaign version), for its characters; the store refuses writes here. */
@Controller("worlds/:w/campaigns/:c/runs/:r")
export class RunItemsController extends ItemsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

export const G3_CONTROLLERS = [WorldItemsController, CampaignItemsController, RunItemsController, CampaignsController];
