import { Body, Controller, Get, Inject, Param, Patch, Post, Put, Req } from "@nestjs/common";
import { CreateSystem, RenameSystem, SetAttributes, type MySystem, type StartingPoint, type SystemView } from "@wanderlust/contracts";
import type { Bundle } from "@wanderlust/engine/system/interpreter";
import { turnOfTheCentury } from "@wanderlust/engine/system/bundles";
import { attributeUsers, attributesOf, copyBundle, domainOf, sampleCharacter, scratchBundle, withAttributes } from "@wanderlust/engine/system/designer";
import { invalid, newId, notFound, type StoredSystem } from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { REPOS, type Repos } from "./deps.ts";
import { SHARED_SYSTEMS } from "./w1.world-home.ts";

/**
 * V1 (docs/figma-journeys.md, "V1 in detail"): a system designer's own systems. Only someone holding the system designer
 * role reaches these, and only their own systems; worlds don't change (they keep playing on the shared systems until V8).
 */
const SHARED_BUNDLES: Record<string, Bundle> = { [turnOfTheCentury.system.id]: turnOfTheCentury };
const platformOf = () => (turnOfTheCentury as unknown as { system: { requiresPlatform: unknown } }).system.requiresPlatform;

const view = (s: StoredSystem): SystemView => {
  const b = s.bundle as unknown as Bundle;
  const d = domainOf(b);
  return {
    id: s.id, name: s.name, revision: s.revision, startedFrom: s.startedFrom,
    attributes: attributesOf(b).map((name) => ({ name, usedBy: attributeUsers(b, name) })),
    kinds: d.kinds, platformEvents: d.platformEvents, counts: d.counts, sample: sampleCharacter(b),
  };
};

@Controller("systems")
@Needs({ roles: ["designer"] })
export class MySystemsController {
  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  @Get("mine")
  async mine(@Req() req: unknown): Promise<MySystem[]> {
    return (await this.repos.systems.mine(signed(req).account.id)).map((s) => {
      const b = s.bundle as unknown as Bundle;
      return { id: s.id, name: s.name, startedFrom: s.startedFrom, attributes: attributesOf(b).length, rules: domainOf(b).counts.rules, updatedAt: s.updatedAt.toISOString() };
    });
  }

  /** Any system I have access to: the shared ones, then my own. */
  @Get("starting-points")
  async startingPoints(@Req() req: unknown): Promise<StartingPoint[]> {
    const mine = await this.repos.systems.mine(signed(req).account.id);
    return [...SHARED_SYSTEMS.map((s) => ({ ...s, mine: false })), ...mine.map((s) => ({ id: s.id, name: s.name, line: s.startedFrom ? `Mine, started from ${s.startedFrom.name}.` : "Mine.", mine: true }))];
  }

  @Post()
  @Needs({ roles: ["designer"], changes: true })
  async create(@Req() req: unknown, @Body() body: unknown): Promise<SystemView> {
    const me = signed(req).account.id;
    const { name, from } = CreateSystem.parse(body);
    const id = newId();
    let bundle: Bundle, startedFrom: StoredSystem["startedFrom"] = null;
    if (!from) bundle = scratchBundle(id, name, platformOf());
    else {
      const shared = SHARED_BUNDLES[from];
      const own = shared ? undefined : await this.repos.systems.byId(me, from);
      const source = shared ?? (own?.bundle as unknown as Bundle | undefined);
      if (!source) throw invalid("You can only start from a shared system or one of your own.");
      bundle = copyBundle(source, id, name);
      startedFrom = { id: from, name: shared ? SHARED_SYSTEMS.find((s) => s.id === from)!.name : own!.name };
    }
    return view(await this.repos.systems.create({ id, ownerId: me, name, bundle: bundle as unknown as Record<string, unknown>, startedFrom }));
  }

  @Get(":id")
  async one(@Req() req: unknown, @Param("id") id: string): Promise<SystemView> {
    return view(await this.own(req, id));
  }

  @Patch(":id")
  @Needs({ roles: ["designer"], changes: true })
  async rename(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<SystemView> {
    const { name, revision } = RenameSystem.parse(body);
    const s = await this.own(req, id);
    const b = { ...(s.bundle as Record<string, unknown>), system: { ...(s.bundle.system as Record<string, unknown>), name } };
    return view(await this.repos.systems.change(s.ownerId, id, revision, { name, bundle: b }));
  }

  /** The attributes, checked against the whole system: one in use can't be removed or renamed, and the refusal names its users. */
  @Put(":id/attributes")
  @Needs({ roles: ["designer"], changes: true })
  async attributes(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<SystemView> {
    const { attributes, revision } = SetAttributes.parse(body);
    const s = await this.own(req, id);
    const next = withAttributes(s.bundle as unknown as Bundle, attributes);
    if (!next.ok) throw invalid(next.problems.join("\n"));
    return view(await this.repos.systems.change(s.ownerId, id, revision, { bundle: next.bundle as unknown as Record<string, unknown> }));
  }

  private async own(req: unknown, id: string) {
    const s = await this.repos.systems.byId(signed(req).account.id, id);
    if (!s) throw notFound("There's no such system among yours.");
    return s;
  }
}

export const V1_CONTROLLERS = [MySystemsController];
