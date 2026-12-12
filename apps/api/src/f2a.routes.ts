import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Req } from "@nestjs/common";
import { ChangeEffect, CreateEffect, IF_MATCH, type Effect, type EffectFields, type ScopeRef } from "@wanderlust/contracts";
import type { ArtifactId } from "@wanderlust/domain";
import { checkRule, compile, render } from "@wanderlust/engine/effectGrammar";
import { NEW_EFFECT_LIFECYCLE } from "@wanderlust/engine/effects";
import { ensureStarterEffects, invalid, notFound, type AuthoringScope, type CampaignScope, type FoldedArtifact, type WorldScope } from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { DRAFTS, REPOS, type Drafts, type Repos } from "./deps.ts";

/**
 * F2a's calls (packages/contracts/src/f2a.ts): effects in a world's or a campaign's draft, like items. A rule is kept as
 * the sentence it was written as and must be one the engine can run; another effect a rule names is named as it's
 * called in the scope. A world's first list gives it the starter library (Loren, 2026-12-12: no built-in effects).
 */

/** The stored fields as the contract has them (every lifecycle field written; defaults only for what's missing). */
const effectFields = (f: Record<string, unknown>): EffectFields => ({
  ...NEW_EFFECT_LIFECYCLE,
  duration: { n: 1, unit: "rounds" },
  description: "",
  rules: [],
  ...(f as Partial<EffectFields>),
  name: String(f.name),
}) as EffectFields;

export const effectView = (f: FoldedArtifact<"effect">): Effect => {
  const fields = effectFields(f.fields);
  return {
    id: f.id,
    fields,
    revision: f.base,
    origin: f.overlaid ? "changed-here" : f.origin === "campaign" ? "campaign" : "world",
    sentences: fields.rules.map((r) => { try { return render(r); } catch { return "(a rule that no longer reads)"; } }),
  };
};

/**
 * What's wrong with a rule, in words, or null: a blank not filled, a choice that isn't one, something the engine can't
 * do yet, an effect that isn't in the scope, or a shortcut that makes an effect of its own (write that effect first).
 */
export function ruleProblem(rule: EffectFields["rules"][number], effectNames: Set<string>): string | null {
  const blank = checkRule(rule);
  if (blank) return blank;
  if (rule.effect !== undefined && !effectNames.has(String(rule.effect))) return `there's no effect called "${rule.effect}" here`;
  const c = compile(rule, (name) => (effectNames.has(name) ? 1 : -1));
  if (c.creates) return "write the effect this makes as an effect of its own, then name it here";
  if (c.notes.length) return `the game can't do this yet: ${c.notes.join("; ")}`;
  return null;
}

const ifMatch = (req: unknown): number => {
  const raw = ((req as { headers: Record<string, string | undefined> }).headers[IF_MATCH] ?? "").replace(/"/g, "").trim();
  if (!/^\d+$/.test(raw)) throw invalid("Name the revision you changed in If-Match.");
  return Number(raw);
};
const ref = (s: AuthoringScope): ScopeRef => ({ worldId: s.worldId, campaignId: s.level === "campaign" ? s.campaignId : null });

class EffectsRoutes {
  constructor(protected readonly repos: Repos, protected readonly drafts: Drafts) {}
  protected scope = (req: unknown) => signed(req).scope as AuthoringScope;
  protected announce(s: AuthoringScope, id: string, revision: number, removed = false) {
    this.drafts.changed({ ref: { scope: ref(s), kind: "effect", id, revision }, removed });
  }
  /** Refuses rules the engine can't run, saying which and why. `self`: the effect's own name (a rule may name it). */
  protected async check(s: AuthoringScope, rules: EffectFields["rules"] | undefined, self: string) {
    if (!rules?.length) return;
    const names = new Set((await this.repos.authoring.list(s, "effect")).map((e) => String(e.fields.name)));
    names.add(self);
    const problems = rules.map((r, i) => [i, ruleProblem(r, names)] as const).filter(([, p]) => p);
    if (problems.length) throw invalid(problems.map(([i, p]) => `Rule ${i + 1}: ${p}.`).join(" "));
  }

  @Get("effects")
  async list(@Req() req: unknown) {
    const s = this.scope(req);
    if (s.level === "world") await ensureStarterEffects(this.repos, s as WorldScope);
    return (await this.repos.authoring.list(s, "effect")).map(effectView).sort((a, b) => a.fields.name.localeCompare(b.fields.name));
  }

  @Get("effects/:id")
  async get(@Req() req: unknown, @Param("id") id: string) {
    const f = await this.repos.authoring.get(this.scope(req), "effect", id as ArtifactId);
    if (!f) throw notFound();
    return effectView(f);
  }

  @Post("effects")
  @Needs({ changes: true })
  async create(@Req() req: unknown, @Body() body: unknown) {
    const { fields } = CreateEffect.parse(body);
    const s = this.scope(req);
    await this.check(s, fields.rules, fields.name);
    const made = effectView(await this.repos.authoring.create(s, { kind: "effect", fields }));
    this.announce(s, made.id, made.revision);
    return made;
  }

  @Patch("effects/:id")
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const { fields } = ChangeEffect.parse(body);
    const s = this.scope(req);
    const now = await this.repos.authoring.get(s, "effect", id as ArtifactId);
    if (!now) throw notFound();
    await this.check(s, fields.rules, fields.name ?? String(now.fields.name));
    const changed = effectView(await this.repos.authoring.revise(s, "effect", id as ArtifactId, ifMatch(req), { fields }));
    this.announce(s, changed.id, changed.revision);
    return changed;
  }

  @Delete("effects/:id")
  @HttpCode(204)
  @Needs({ changes: true })
  async remove(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const base = ifMatch(req);
    await this.repos.authoring.remove(s, "effect", id as ArtifactId, base);
    this.announce(s, id, base + 1, true);
  }
}

@Controller("worlds/:w")
export class WorldEffectsController extends EffectsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

@Controller("worlds/:w/campaigns/:c")
export class CampaignEffectsController extends EffectsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }

  /** Back to the world's effect: the campaign's change to it is dropped. */
  @Delete("effects/:id/overlay")
  @Needs({ changes: true })
  async revert(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const back = effectView(await this.repos.authoring.revert(s as CampaignScope, "effect", id as ArtifactId, ifMatch(req)));
    this.announce(s, back.id, back.revision);
    return back;
  }
}

export const F2A_CONTROLLERS = [WorldEffectsController, CampaignEffectsController];
