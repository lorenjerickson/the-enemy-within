import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Req } from "@nestjs/common";
import { ChangeScript, CreateScript, IF_MATCH, type Script, type ScriptFields, type ScopeRef } from "@wanderlust/contracts";
import type { ArtifactId } from "@wanderlust/domain";
import { checkScript, runsOf, scriptLine } from "@wanderlust/engine/scriptLanguage";
import {
  invalid, notFound, ServiceError,
  type AuthoringScope, type CampaignScope, type FoldedArtifact,
} from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { DRAFTS, REPOS, type Drafts, type Repos } from "./deps.ts";

/**
 * F2f's calls: the scripts library in a world's or a campaign's draft (packages/contracts/src/f2f.ts). A script is
 * checked with the game's script language's parser and never run; the scripts it runs with run('…') are listed, and
 * those not in the library flagged. Names are unique case aside across the world (D14): the store refuses a name
 * another script has where it was made; a rename in a campaign's layer is checked here against what the campaign sees.
 */

const origin = (f: { overlaid: boolean; origin: string }) => (f.overlaid ? "changed-here" : f.origin === "campaign" ? "campaign" : "world") as Script["origin"];

function fieldsOf(f: FoldedArtifact<"script">): ScriptFields {
  const raw = f.fields as Record<string, unknown>;
  return { name: f.fields.name, description: (raw.description as string | undefined) ?? "", source: (raw.source as string | undefined) ?? "" };
}

const view = (f: FoldedArtifact<"script">, names: Set<string>): Script => {
  const fields = fieldsOf(f);
  const runs = runsOf(fields.source);
  const missing = runs.filter((r) => !names.has(r.toLowerCase()));
  return { id: f.id, fields, revision: f.base, origin: origin(f), card: scriptLine(runs, missing), runs, missing };
};

const ifMatch = (req: unknown): number => {
  const raw = ((req as { headers: Record<string, string | undefined> }).headers[IF_MATCH] ?? "").replace(/"/g, "").trim();
  if (!/^\d+$/.test(raw)) throw invalid("Name the revision you changed in If-Match.");
  return Number(raw);
};
const ref = (s: AuthoringScope): ScopeRef => ({ worldId: s.worldId, campaignId: s.level === "campaign" ? s.campaignId : null });

class ScriptsRoutes {
  constructor(protected readonly repos: Repos, protected readonly drafts: Drafts) {}
  protected scope = (req: unknown) => signed(req).scope as AuthoringScope;
  protected announce(s: AuthoringScope, id: string, revision: number, removed = false) {
    this.drafts.changed({ ref: { scope: ref(s), kind: "script", id, revision }, removed });
  }
  protected all = (s: AuthoringScope) => this.repos.authoring.list(s, "script");
  protected names = (all: FoldedArtifact<"script">[]) => new Set(all.map((f) => f.fields.name.toLowerCase()));

  /** Throws `invalid` if the script doesn't parse, or another script here has its name. */
  protected check(f: ScriptFields, id: string | null, all: FoldedArtifact<"script">[]) {
    const problems: string[] = [];
    const same = all.find((o) => o.id !== id && o.fields.name.toLowerCase() === f.name.trim().toLowerCase());
    if (same) problems.push(`There's already a script called ${same.fields.name}.`);
    const wrong = checkScript(f.source);
    if (wrong) problems.push(`The script has a mistake on ${wrong.replace(/^Line /, "line ")}.`);
    if (problems.length) throw invalid(problems.join(" "));
  }
  /** The store's own refusal (a name held where this scope can't see, like another campaign's), in words. */
  protected async named<T>(name: string, write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (e) {
      if (e instanceof ServiceError && e.reason === "name-taken") throw invalid(`There's already a script called ${name.trim()} in this world.`);
      throw e;
    }
  }

  @Get("scripts")
  async list(@Req() req: unknown) {
    const all = await this.all(this.scope(req));
    const names = this.names(all);
    return all.map((f) => view(f, names));
  }

  @Get("scripts/:id")
  async get(@Req() req: unknown, @Param("id") id: string) {
    const all = await this.all(this.scope(req));
    const f = all.find((x) => x.id === id);
    if (!f) throw notFound();
    return view(f, this.names(all));
  }

  @Post("scripts")
  @Needs({ changes: true })
  async create(@Req() req: unknown, @Body() body: unknown) {
    const s = this.scope(req);
    const { fields } = CreateScript.parse(body);
    this.check(fields, null, await this.all(s));
    const made = await this.named(fields.name, () => this.repos.authoring.create(s, { kind: "script", fields: fields as never }));
    this.announce(s, made.id, made.base);
    return view(made, this.names(await this.all(s)));
  }

  @Patch("scripts/:id")
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const { fields: changes } = ChangeScript.parse(body);
    const s = this.scope(req);
    const all = await this.all(s);
    const current = all.find((x) => x.id === id);
    if (!current) throw notFound();
    const f = { ...fieldsOf(current), ...changes };
    this.check(f, id, all);
    const revised = await this.named(f.name, () => this.repos.authoring.revise(s, "script", id as ArtifactId, ifMatch(req), { fields: changes as never }));
    this.announce(s, revised.id, revised.base);
    return view(revised, this.names(await this.all(s)));
  }

  @Delete("scripts/:id")
  @HttpCode(204)
  @Needs({ changes: true })
  async remove(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const base = ifMatch(req);
    await this.repos.authoring.remove(s, "script", id as ArtifactId, base);
    this.announce(s, id, base + 1, true);
  }
}

@Controller("worlds/:w")
export class WorldScriptsController extends ScriptsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

@Controller("worlds/:w/campaigns/:c")
export class CampaignScriptsController extends ScriptsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }

  /** Back to the world's script: the campaign's change to it is dropped. */
  @Delete("scripts/:id/overlay")
  @Needs({ changes: true })
  async revert(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const back = await this.repos.authoring.revert(s as CampaignScope, "script", id as ArtifactId, ifMatch(req));
    this.announce(s, back.id, back.base);
    return view(back, this.names(await this.all(s)));
  }
}

export const F2F_CONTROLLERS = [WorldScriptsController, CampaignScriptsController];
