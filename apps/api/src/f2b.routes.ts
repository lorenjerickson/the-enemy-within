import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Req } from "@nestjs/common";
import { ChangeAction, CreateAction, IF_MATCH, type Action, type ActionFields, type ScopeRef } from "@wanderlust/contracts";
import type { ArtifactId } from "@wanderlust/domain";
import { actionCard, NEW_ACTION } from "@wanderlust/engine/actionCard";
import { effectFromFields } from "@wanderlust/engine/effectGrammar";
import type { Effect } from "@wanderlust/engine/effects";
import { isDiceFormula } from "@wanderlust/engine/itemTypes";
import { invalid, notFound, type AuthoringScope, type CampaignScope, type FoldedArtifact } from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { DRAFTS, REPOS, type Drafts, type Repos } from "./deps.ts";

/**
 * F2b's calls (packages/contracts/src/f2b.ts): actions in a world's or a campaign's draft, like effects. An action
 * names the effects it puts on its user or target, as they're called in the scope; each answer carries its card, read
 * the way a player will see it (the engine's reading, ported from the frozen app).
 */

/** The stored fields as the contract has them (defaults only for what's missing). */
const actionFields = (f: Record<string, unknown>): ActionFields => ({ ...NEW_ACTION, ...(f as Partial<ActionFields>), name: String(f.name) }) as ActionFields;

/** The scope's effects as the engine runs them, by name (for reading a card). */
async function effectsByName(repos: Repos, s: AuthoringScope): Promise<Map<string, Effect>> {
  const all = await repos.authoring.list(s, "effect");
  const ids = new Map(all.map((e, i) => [String(e.fields.name), i + 1]));
  return new Map(all.map((e, i) => [String(e.fields.name), effectFromFields(e.fields as never, i + 1, (n) => ids.get(n) ?? -1)]));
}

const view = (f: FoldedArtifact<"action">, effects: Map<string, Effect>): Action => {
  const fields = actionFields(f.fields);
  let card: string;
  try { card = actionCard(fields as Parameters<typeof actionCard>[0], (n) => effects.get(n)); } catch { card = "(this action no longer reads)"; }
  return { id: f.id, fields, revision: f.base, origin: f.overlaid ? "changed-here" : f.origin === "campaign" ? "campaign" : "world", card };
};

const SIGNED = /^[+-]?\d+$/;
/** What's wrong with an action's fields, in words: dice that aren't dice, or an effect that isn't in the scope. */
export function actionProblems(f: Partial<ActionFields>, effectNames: Set<string>): string[] {
  const out: string[] = [];
  if (f.damage && !isDiceFormula(f.damage)) out.push(`the damage "${f.damage}" isn't dice (like 1d8 or 2d6+3)`);
  if (f.attack && !SIGNED.test(f.attack)) out.push(`the bonus to hit "${f.attack}" isn't a number (like +4)`);
  for (const b of f.boosts ?? []) if (b.value && !SIGNED.test(b.value) && !isDiceFormula(b.value.replace(/^\+/, ""))) out.push(`"${b.value}" isn't a number or dice`);
  for (const e of f.effects ?? []) if (!effectNames.has(e.name)) out.push(`there's no effect called "${e.name}" here`);
  return out;
}

const ifMatch = (req: unknown): number => {
  const raw = ((req as { headers: Record<string, string | undefined> }).headers[IF_MATCH] ?? "").replace(/"/g, "").trim();
  if (!/^\d+$/.test(raw)) throw invalid("Name the revision you changed in If-Match.");
  return Number(raw);
};
const ref = (s: AuthoringScope): ScopeRef => ({ worldId: s.worldId, campaignId: s.level === "campaign" ? s.campaignId : null });

class ActionsRoutes {
  constructor(protected readonly repos: Repos, protected readonly drafts: Drafts) {}
  protected scope = (req: unknown) => signed(req).scope as AuthoringScope;
  protected announce(s: AuthoringScope, id: string, revision: number, removed = false) {
    this.drafts.changed({ ref: { scope: ref(s), kind: "action", id, revision }, removed });
  }
  /** Refuses what the game can't use, saying what and why; gives the scope's effects for the card. */
  protected async check(s: AuthoringScope, f: Partial<ActionFields>) {
    const effects = await effectsByName(this.repos, s);
    const problems = actionProblems(f, new Set(effects.keys()));
    if (problems.length) throw invalid(`${problems.map((p) => p[0]!.toUpperCase() + p.slice(1)).join(". ")}.`);
    return effects;
  }

  @Get("actions")
  async list(@Req() req: unknown) {
    const s = this.scope(req);
    const effects = await effectsByName(this.repos, s);
    return (await this.repos.authoring.list(s, "action")).map((a) => view(a, effects)).sort((a, b) => a.fields.name.localeCompare(b.fields.name));
  }

  @Get("actions/:id")
  async get(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const f = await this.repos.authoring.get(s, "action", id as ArtifactId);
    if (!f) throw notFound();
    return view(f, await effectsByName(this.repos, s));
  }

  @Post("actions")
  @Needs({ changes: true })
  async create(@Req() req: unknown, @Body() body: unknown) {
    const { fields } = CreateAction.parse(body);
    const s = this.scope(req);
    const effects = await this.check(s, fields);
    const made = view(await this.repos.authoring.create(s, { kind: "action", fields }), effects);
    this.announce(s, made.id, made.revision);
    return made;
  }

  @Patch("actions/:id")
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const { fields } = ChangeAction.parse(body);
    const s = this.scope(req);
    if (!(await this.repos.authoring.get(s, "action", id as ArtifactId))) throw notFound();
    const effects = await this.check(s, fields);
    const changed = view(await this.repos.authoring.revise(s, "action", id as ArtifactId, ifMatch(req), { fields }), effects);
    this.announce(s, changed.id, changed.revision);
    return changed;
  }

  @Delete("actions/:id")
  @HttpCode(204)
  @Needs({ changes: true })
  async remove(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const base = ifMatch(req);
    await this.repos.authoring.remove(s, "action", id as ArtifactId, base);
    this.announce(s, id, base + 1, true);
  }
}

@Controller("worlds/:w")
export class WorldActionsController extends ActionsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

@Controller("worlds/:w/campaigns/:c")
export class CampaignActionsController extends ActionsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }

  /** Back to the world's action: the campaign's change to it is dropped. */
  @Delete("actions/:id/overlay")
  @Needs({ changes: true })
  async revert(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const back = view(await this.repos.authoring.revert(s as CampaignScope, "action", id as ArtifactId, ifMatch(req)), await effectsByName(this.repos, s));
    this.announce(s, back.id, back.revision);
    return back;
  }
}

export const F2B_CONTROLLERS = [WorldActionsController, CampaignActionsController];
