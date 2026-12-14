import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Req } from "@nestjs/common";
import {
  ChangeCreature, CreateCreature, IF_MATCH, NEW_CREATURE,
  type Creature, type CreatureFields, type EquipSlot, type ScopeRef,
} from "@wanderlust/contracts";
import type { ArtifactId } from "@wanderlust/domain";
import { creatureLine, creatureProblems } from "@wanderlust/engine/creatureCard";
import {
  getMedia, invalid, notFound,
  type AuthoringScope, type CampaignScope, type FoldedArtifact, type FoldedLink, type WorldScope,
} from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { DRAFTS, REPOS, type Drafts, type Repos } from "./deps.ts";
import { capital, gearOf, settleCopies } from "./f2c.items.ts";

/**
 * F2d's calls: creatures in a world's or a campaign's draft (packages/contracts/src/f2d.ts). The stat block and the
 * creature's own copies are fields; its portrait, tokens and the items in its slots are links (D14a), every one checked
 * and read in the scope: a campaign's creature can equip the campaign's own items and copy the campaign's own effects.
 * An item removed since leaves its slot empty.
 */

/** The fields a creature keeps (its equipment's slots are `slots`; what's in them, links). */
const STORED = ["name", "type", "description", "height", "health", "attributes", "movement", "effects", "actions", "playable"] as const;
export const PICTURES = { image: "image", tokenOverhead: "token-overhead", tokenSide: "token-side" } as const;
export const PICTURE_WORDS = { image: "portrait", tokenOverhead: "overhead token", tokenSide: "side-on token" } as const;
export const equipLink = (slot: string) => `equip:${slot}`;

type Link = { kind: string; to: ArtifactId };

export function fieldsOf(f: Record<string, unknown>, links: FoldedLink[], items: Set<string>): CreatureFields {
  const stored = Object.fromEntries(STORED.filter((k) => f[k] !== undefined).map((k) => [k, f[k]]));
  const link = (kind: string) => links.find((l) => l.kind === kind)?.to ?? null;
  const slots = (f.slots as EquipSlot[] | undefined) ?? [];
  return {
    ...NEW_CREATURE,
    ...(stored as Partial<CreatureFields>),
    image: link(PICTURES.image), tokenOverhead: link(PICTURES.tokenOverhead), tokenSide: link(PICTURES.tokenSide),
    equipment: Object.fromEntries(slots.map((slot) => {
      const to = link(equipLink(slot));
      return [slot, to && items.has(to) ? to : null];
    })),
  };
}

const view = (f: FoldedArtifact<"creature">, items: Set<string>): Creature => {
  const fields = fieldsOf(f.fields, f.links, items);
  return {
    id: f.id, fields, revision: f.base,
    origin: f.overlaid ? "changed-here" : f.origin === "campaign" ? "campaign" : "world",
    card: creatureLine(fields),
  };
};

const linksOf = (f: CreatureFields): Link[] => [
  ...(Object.keys(PICTURES) as (keyof typeof PICTURES)[]).flatMap((k) => (f[k] ? [{ kind: PICTURES[k], to: f[k] as ArtifactId }] : [])),
  ...Object.entries(f.equipment).flatMap(([slot, to]) => (to ? [{ kind: equipLink(slot), to: to as ArtifactId }] : [])),
];

const ifMatch = (req: unknown): number => {
  const raw = ((req as { headers: Record<string, string | undefined> }).headers[IF_MATCH] ?? "").replace(/"/g, "").trim();
  if (!/^\d+$/.test(raw)) throw invalid("Name the revision you changed in If-Match.");
  return Number(raw);
};
const ref = (s: AuthoringScope): ScopeRef => ({ worldId: s.worldId, campaignId: s.level === "campaign" ? s.campaignId : null });

class CreaturesRoutes {
  constructor(protected readonly repos: Repos, protected readonly drafts: Drafts) {}
  protected scope = (req: unknown) => signed(req).scope as AuthoringScope;
  protected announce(s: AuthoringScope, id: string, revision: number, removed = false) {
    this.drafts.changed({ ref: { scope: ref(s), kind: "creature", id, revision }, removed });
  }
  protected items = async (s: AuthoringScope) => new Set((await this.repos.authoring.list(s, "item")).map((i) => i.id as string));

  /** The creature as it may be kept: its copies settled; throws `invalid` naming each problem. */
  protected async check(s: AuthoringScope, f: CreatureFields, was: CreatureFields | null) {
    const problems = creatureProblems(f);
    const copies = await settleCopies(this.repos, s, f, was, "creature");
    problems.push(...copies.problems);
    for (const k of Object.keys(PICTURES) as (keyof typeof PICTURES)[]) {
      const id = f[k];
      if (!id) continue;
      const m = await getMedia(this.repos.authoring, this.repos.media, s as WorldScope, id as ArtifactId);
      if (!m || m.kind !== "image") problems.push(`the ${PICTURE_WORDS[k]} isn't an image in the world's media`);
    }
    for (const [slot, id] of Object.entries(f.equipment)) {
      if (!id) continue;
      const item = await this.repos.authoring.get(s, "item", id as ArtifactId);
      if (!item) { problems.push(`there's no such item here for the ${slot} slot`); continue; }
      const fits = gearOf(item.fields).slots;
      if (!fits.includes(slot as EquipSlot))
        problems.push(`${item.fields.name} can't go in the ${slot} slot (${fits.length ? `it goes in: ${fits.join(", ")}` : "it can't be equipped"})`);
    }
    if (problems.length) throw invalid(problems.map((p) => `${capital(p)}.`).join(" "));
    return { ...f, effects: copies.effects, actions: copies.actions };
  }

  @Get("creatures")
  async list(@Req() req: unknown) {
    const s = this.scope(req);
    const items = await this.items(s);
    return (await this.repos.authoring.list(s, "creature")).map((f) => view(f, items));
  }

  @Get("creatures/:id")
  async get(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const f = await this.repos.authoring.get(s, "creature", id as ArtifactId);
    if (!f) throw notFound();
    return view(f, await this.items(s));
  }

  @Post("creatures")
  @Needs({ changes: true })
  async create(@Req() req: unknown, @Body() body: unknown) {
    const s = this.scope(req);
    const f = await this.check(s, CreateCreature.parse(body).fields, null);
    const stored = { ...Object.fromEntries(STORED.filter((k) => f[k] !== undefined).map((k) => [k, f[k]])), slots: Object.keys(f.equipment) };
    const made = view(await this.repos.authoring.create(s, { kind: "creature", fields: stored as never, links: linksOf(f) }), await this.items(s));
    this.announce(s, made.id, made.revision);
    return made;
  }

  @Patch("creatures/:id")
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const { fields: changes } = ChangeCreature.parse(body);
    const s = this.scope(req);
    const current = await this.repos.authoring.get(s, "creature", id as ArtifactId);
    if (!current) throw notFound();
    const was = view(current, await this.items(s)).fields;
    const f = await this.check(s, { ...was, ...changes }, was);
    // Only what the change touches is written, so a campaign's change holds just that (and its revert undoes just that).
    const fields = {
      ...Object.fromEntries(STORED.filter((k) => k in changes).map((k) => [k, f[k]])),
      ...("equipment" in changes ? { slots: Object.keys(f.equipment) } : {}),
    };
    const touchesLinks = "equipment" in changes || Object.keys(PICTURES).some((k) => k in changes);
    const revised = await this.repos.authoring.revise(s, "creature", id as ArtifactId, ifMatch(req), { fields: fields as never, ...(touchesLinks ? { links: linksOf(f) } : {}) });
    const changed = view(revised, await this.items(s));
    this.announce(s, changed.id, changed.revision);
    return changed;
  }

  @Delete("creatures/:id")
  @HttpCode(204)
  @Needs({ changes: true })
  async remove(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const base = ifMatch(req);
    await this.repos.authoring.remove(s, "creature", id as ArtifactId, base);
    this.announce(s, id, base + 1, true);
  }
}

@Controller("worlds/:w")
export class WorldCreaturesController extends CreaturesRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

@Controller("worlds/:w/campaigns/:c")
export class CampaignCreaturesController extends CreaturesRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }

  /** Back to the world's creature: the campaign's change to it, fields and links, is dropped. */
  @Delete("creatures/:id/overlay")
  @Needs({ changes: true })
  async revert(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const back = view(await this.repos.authoring.revert(s as CampaignScope, "creature", id as ArtifactId, ifMatch(req)), await this.items(s));
    this.announce(s, back.id, back.revision);
    return back;
  }
}

/** F3d1: read as a run sees it (its pinned campaign version), for its characters; the store refuses writes here. */
@Controller("worlds/:w/campaigns/:c/runs/:r")
export class RunCreaturesController extends CreaturesRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

export const F2D_CONTROLLERS = [WorldCreaturesController, CampaignCreaturesController, RunCreaturesController];
