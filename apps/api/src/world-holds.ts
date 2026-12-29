import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Req } from "@nestjs/common";
import { ChangeHeld, CreateHeld, IF_MATCH, type HeldList, type HeldThing } from "@wanderlust/contracts";
import type { ArtifactId } from "@wanderlust/domain";
import { blanksOf, cantFill, filledIn, heldThing, inLists, worldLists, type Held } from "@wanderlust/engine/system/held-by-world";
import { callIt } from "@wanderlust/engine/system/live";
import { invalid, notFound, type FoldedArtifact, type WorldScope } from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { DRAFTS, REPOS, type Drafts, type Repos } from "./deps.ts";
import { systemOf, type PlayedSystem } from "./system.ts";

/**
 * What a world holds: its system's World entity says which lists there are and what goes in them, and the GM adds those
 * and fills in their fields. Nothing here knows what any of them is.
 */
type Kept = Held & { revision: number };
const keptOf = (a: FoldedArtifact<"thing">): Kept => ({ id: a.id, in: a.fields.in, is: a.fields.is, values: a.fields.values, revision: a.base });
/** What a world holds, as it's kept: all of it, whether or not its system still has a place for it. */
export const heldIn = async (repos: Repos, s: WorldScope): Promise<Kept[]> => (await repos.authoring.list(s, "thing")).map(keptOf);

const view = (system: PlayedSystem, h: Kept): HeldThing => {
  const thing = heldThing(system.bundle, h), what = worldLists(system.bundle).find((l) => l.key === h.in)?.can.find((c) => c.id === h.is)?.name ?? "";
  return { id: h.id, is: h.is, what, name: callIt(system.bundle, thing), revision: h.revision, values: filledIn(system.bundle, h.is, h.values) };
};
const ifMatch = (req: unknown): number => {
  const raw = ((req as { headers: Record<string, string | undefined> }).headers[IF_MATCH] ?? "").replace(/"/g, "").trim();
  if (!/^\d+$/.test(raw)) throw invalid("Name the revision you changed in If-Match.");
  return Number(raw);
};

@Controller("worlds/:w/holds")
export class WorldHoldsController {
  constructor(@Inject(REPOS) private readonly repos: Repos, @Inject(DRAFTS) private readonly drafts: Drafts) {}
  private scope = (req: unknown) => signed(req).scope as WorldScope;
  private announce(s: WorldScope, id: string, revision: number, removed = false) {
    this.drafts.changed({ ref: { scope: { worldId: s.worldId, campaignId: null }, kind: "thing", id, revision }, removed });
  }
  /** The fields to keep, or a 400 that says what's wrong with one. */
  private fields(system: PlayedSystem, h: Omit<Held, "id">) {
    const bad = cantFill(system.bundle, h.is, h.values);
    if (bad) throw invalid(bad);
    return { in: h.in, is: h.is, values: h.values, name: callIt(system.bundle, heldThing(system.bundle, { id: "", ...h })) } as { in: string; is: string; name: string; values: Record<string, never> };
  }

  @Get()
  async lists(@Req() req: unknown): Promise<HeldList[]> {
    const s = this.scope(req), [system, held] = await Promise.all([systemOf(this.repos, s), heldIn(this.repos, s)]);
    return inLists(system.bundle, held).map(({ list, things }) => ({
      key: list.key, label: list.label, can: list.can.map((c) => ({ ...c, blanks: blanksOf(system.bundle, c.id) })),
      things: things.map((t) => view(system, t.held)).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)),
    }));
  }

  @Post()
  @Needs({ changes: true })
  async add(@Req() req: unknown, @Body() body: unknown): Promise<HeldThing> {
    const h = CreateHeld.parse(body), s = this.scope(req), system = await systemOf(this.repos, s);
    const list = worldLists(system.bundle).find((l) => l.key === h.in);
    if (!list) throw invalid("The world's system has no such list on its World.");
    if (!list.can.some((c) => c.id === h.is)) throw invalid(`${list.label} can't have one of those.`);
    const made = await this.repos.authoring.create(s, { kind: "thing", fields: this.fields(system, h) });
    this.announce(s, made.id, made.base);
    return view(system, keptOf(made));
  }

  @Patch(":id")
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<HeldThing> {
    const { values } = ChangeHeld.parse(body), s = this.scope(req), system = await systemOf(this.repos, s);
    const now = await this.repos.authoring.get(s, "thing", id as ArtifactId);
    if (!now) throw notFound();
    const h = keptOf(now);
    // What isn't on its form, because the system has no field for it any more, stays as it was.
    const { name } = this.fields(system, { ...h, values }), all = { ...h.values, ...values } as Record<string, never>;
    const changed = await this.repos.authoring.revise(s, "thing", id as ArtifactId, ifMatch(req), { fields: { name, values: all } });
    this.announce(s, changed.id, changed.base);
    return view(system, keptOf(changed));
  }

  @Delete(":id")
  @HttpCode(204)
  @Needs({ changes: true })
  async remove(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req), base = ifMatch(req);
    await this.repos.authoring.remove(s, "thing", id as ArtifactId, base);
    this.announce(s, id, base + 1, true);
  }
}

export const WORLD_HOLDS_CONTROLLERS = [WorldHoldsController];
