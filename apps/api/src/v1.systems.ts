import { Body, Controller, Get, Inject, Param, Patch, Post, Put, Query, Req } from "@nestjs/common";
import { SaveFilter, SaveFormula, TryFilter, type FilterResult, RemoveCondition, SaveCondition, TryCondition, type ConditionResult, SaveDiagram, type Diagram, AddKind, CreateSystem, Example as ExampleBody, SaveEvent, SetFields, SetPhrase, Happen, RenameSystem, SaveExample, SaveRule, SetAttributes, SetListValues, SetMeasurement, SetTokenSpace, type Happened, type MySystem, type RuleStart, type RuleView, type StartingPoint, type SystemView } from "@wanderlust/contracts";
import type { Bundle } from "@wanderlust/engine/system/interpreter";
import { turnOfTheCentury } from "@wanderlust/engine/system/bundles";
import {
  attributeUsers, attributesOf, copyBundle, domainOf, examplesOf, happen, runExample, sampleCharacter, scratchBundle, sentenceWords, thingsFrom,
  valuesInScope, withAttributes, withExample, listsOf, withListValues, measurementOf, withMeasurement, withTokenSpace, withRule, rulesListed, writtenRules, type Example, type Sentence,
  phraseOf, withEvent, withFields, withKind, withPhrase,
} from "@wanderlust/engine/system/designer";
import { numbered } from "@wanderlust/engine/numbers";
import { conditionsOf, gatherConditions, tryCondition, useProblems, vocabularyOf, withCondition, withoutCondition } from "@wanderlust/engine/system/conditions";
import { drawnFormulasOf, withFormula, withoutFormula } from "@wanderlust/engine/system/drawn-formulas";
import { filtersOf, tryFilter, withFilter, withoutFilter } from "@wanderlust/engine/system/filters";
import { drawnRules } from "@wanderlust/engine/system/rule-graph";
import { withAppEntities } from "@wanderlust/engine/system/app-entities";
import { drawEnums, enumsOf, withDiagram } from "@wanderlust/engine/system/enums";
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

/**
 * A system as it's opened: a diagram saved with its own inside/outside tests reads as using the system's conditions, and
 * the entities every system has are in it. The next save keeps it so.
 */
export function opened(bundle: unknown): Bundle {
  const b = gatherConditions(bundle as Bundle), drawn = (b as { diagram?: Diagram }).diagram, all = drawn && withAppEntities(drawn);
  if (!all || all === drawn) return b;
  const next = withDiagram(b, all);
  return next.ok ? next.bundle : b;
}
const view = (s: StoredSystem): SystemView => {
  const b = opened(s.bundle);
  const d = domainOf(b);
  const drawn = (b as { diagram?: Diagram }).diagram;
  return {
    diagram: drawn && drawEnums(b, drawn),
    id: s.id, name: s.name, revision: s.revision, startedFrom: s.startedFrom,
    attributes: attributesOf(b).map((name) => ({ name, usedBy: attributeUsers(b, name) })),
    kinds: d.kinds, platformEvents: d.platformEvents, counts: d.counts, sample: sampleCharacter(b), lists: listsOf(b), enums: enumsOf(b), conditions: conditionsOf(b), filters: filtersOf(b), formulas: drawnFormulasOf(b), vocabulary: vocabularyOf(b), measurement: measurementOf(b),
    rules: rulesListed(b), drawn: drawnRules(b).map((d) => ({ card: d.card, problem: "problem" in d ? d.problem : null, ...("note" in d && d.note ? { note: d.note } : {}) })),
    written: writtenRules(b).map((r) => { const ex = examplesOf(b, r.id); return { id: r.id, name: r.name ?? r.id, when: String(r.when), examples: ex.length, passing: ex.filter((e) => runExample(b, e).passes).length }; }),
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
    const { name, from, measures } = CreateSystem.parse(body);
    const id = newId();
    let bundle: Bundle, startedFrom: StoredSystem["startedFrom"] = null;
    if (!from) bundle = opened({ ...scratchBundle(id, name, platformOf(), measures ?? "imperial"), diagram: { version: 1, cards: [], wires: [] } });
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

  /** The drawing is a draft beside the executable rules, but its enums are the system's lists: both are saved, or neither. */
  @Put(":id/diagram")
  @Needs({ roles: ["designer"], changes: true })
  async saveDiagram(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const { diagram, revision } = SaveDiagram.parse(numbered(body));
    return this.change(req, id, revision, (b) => {
      const next = withDiagram(b, withAppEntities(diagram)); // none of the app's own can be taken off it
      if (!next.ok) return next;
      const bundle = gatherConditions(next.bundle), problems = useProblems(bundle);
      return problems.length ? { ok: false, problems } : { ok: true, bundle };
    });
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

  /** V3b: a list's values, checked against the whole system: one in use can't be removed or renamed. */
  @Put(":id/lists/:list")
  @Needs({ roles: ["designer"], changes: true })
  async listValues(@Req() req: unknown, @Param("id") id: string, @Param("list") list: string, @Body() body: unknown): Promise<SystemView> {
    const { values, revision } = SetListValues.parse(body);
    return this.change(req, id, revision, (b) => withListValues(b, list, values));
  }

  // ── Conditions: the system's named yes/no tests, each one of its own formulas ──

  @Post(":id/conditions")
  @Needs({ roles: ["designer"], changes: true })
  async addCondition(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<SystemView> {
    const { condition, revision } = SaveCondition.parse(body);
    return this.change(req, id, revision, (b) => withCondition(b, condition));
  }

  @Put(":id/conditions/:condition")
  @Needs({ roles: ["designer"], changes: true })
  async saveCondition(@Req() req: unknown, @Param("id") id: string, @Param("condition") at: string, @Body() body: unknown): Promise<SystemView> {
    const { condition, revision } = SaveCondition.parse(body);
    return this.change(req, id, revision, (b) => withCondition(b, condition, at));
  }

  /** Refused while anything uses it, naming what does. */
  @Post(":id/conditions/:condition/remove")
  @Needs({ roles: ["designer"], changes: true })
  async removeCondition(@Req() req: unknown, @Param("id") id: string, @Param("condition") at: string, @Body() body: unknown): Promise<SystemView> {
    const { revision } = RemoveCondition.parse(body);
    return this.change(req, id, revision, (b) => withoutCondition(b, at));
  }

  /** An example tried on a condition as it's written now: its answer, or the next thing it needs to be told. Nothing is kept. */
  @Post(":id/conditions/try")
  async tryCondition(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<ConditionResult> {
    const { id: at, condition, facts, expect } = TryCondition.parse(body);
    const b = gatherConditions((await this.own(req, id)).bundle as unknown as Bundle), r = tryCondition(b, condition, { facts, expect }, at);
    if (!r.ok) throw invalid(r.problems.join("\n"));
    return r.result;
  }

  // ── Filters: the system's named picks from a list, kept the same way ──

  @Post(":id/filters")
  @Needs({ roles: ["designer"], changes: true })
  async addFilter(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<SystemView> {
    const { filter, revision } = SaveFilter.parse(body);
    return this.change(req, id, revision, (b) => withFilter(b, filter));
  }

  @Put(":id/filters/:filter")
  @Needs({ roles: ["designer"], changes: true })
  async saveFilter(@Req() req: unknown, @Param("id") id: string, @Param("filter") at: string, @Body() body: unknown): Promise<SystemView> {
    const { filter, revision } = SaveFilter.parse(body);
    return this.change(req, id, revision, (b) => withFilter(b, filter, at));
  }

  @Post(":id/filters/:filter/remove")
  @Needs({ roles: ["designer"], changes: true })
  async removeFilter(@Req() req: unknown, @Param("id") id: string, @Param("filter") at: string, @Body() body: unknown): Promise<SystemView> {
    const { revision } = RemoveCondition.parse(body);
    return this.change(req, id, revision, (b) => withoutFilter(b, at));
  }

  @Post(":id/filters/try")
  async tryFilter(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<FilterResult> {
    const { id: at, filter, facts, keep } = TryFilter.parse(body);
    const b = gatherConditions((await this.own(req, id)).bundle as unknown as Bundle), r = tryFilter(b, filter, { facts, keep }, at);
    if (!r.ok) throw invalid(r.problems.join("\n"));
    return r.result;
  }

  // ── Formulas: what something comes to, drawn and kept the same way ──

  @Post(":id/formulas")
  @Needs({ roles: ["designer"], changes: true })
  async addFormula(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<SystemView> {
    const { formula, revision } = SaveFormula.parse(body);
    return this.change(req, id, revision, (b) => withFormula(b, formula));
  }

  @Put(":id/formulas/:formula")
  @Needs({ roles: ["designer"], changes: true })
  async saveFormula(@Req() req: unknown, @Param("id") id: string, @Param("formula") at: string, @Body() body: unknown): Promise<SystemView> {
    const { formula, revision } = SaveFormula.parse(body);
    return this.change(req, id, revision, (b) => withFormula(b, formula, at));
  }

  @Post(":id/formulas/:formula/remove")
  @Needs({ roles: ["designer"], changes: true })
  async removeFormula(@Req() req: unknown, @Param("id") id: string, @Param("formula") at: string, @Body() body: unknown): Promise<SystemView> {
    const { revision } = RemoveCondition.parse(body);
    return this.change(req, id, revision, (b) => withoutFormula(b, at));
  }

  /** V4a: imperial or metric. It can change until a world plays on the system (none does before sharing, V8). */
  @Put(":id/measurement")
  @Needs({ roles: ["designer"], changes: true })
  async measurement(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<SystemView> {
    const { measures, revision } = SetMeasurement.parse(body);
    return this.change(req, id, revision, (b) => withMeasurement(b, measures));
  }

  /** V4a: one token's space, the system's own, in its unit. */
  @Put(":id/token-space")
  @Needs({ roles: ["designer"], changes: true })
  async tokenSpace(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<SystemView> {
    const { value, revision } = SetTokenSpace.parse(body);
    return this.change(req, id, revision, (b) => withTokenSpace(b, value));
  }

  // ── V3: a kind of my own, its data, and what can happen to it ──

  @Post(":id/kinds")
  @Needs({ roles: ["designer"], changes: true })
  async addKind(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<SystemView> {
    const { name, revision } = AddKind.parse(body);
    return this.change(req, id, revision, (b) => withKind(b, name));
  }

  @Put(":id/kinds/:kind/fields")
  @Needs({ roles: ["designer"], changes: true })
  async fields(@Req() req: unknown, @Param("id") id: string, @Param("kind") kind: string, @Body() body: unknown): Promise<SystemView> {
    const { fields, revision } = SetFields.parse(body);
    return this.change(req, id, revision, (b) => withFields(b, kind, fields));
  }

  @Post(":id/events")
  @Needs({ roles: ["designer"], changes: true })
  async addEvent(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<SystemView> {
    const { event, revision } = SaveEvent.parse(body);
    return this.change(req, id, revision, (b) => withEvent(b, event));
  }

  @Put(":id/events/:event")
  @Needs({ roles: ["designer"], changes: true })
  async saveEvent(@Req() req: unknown, @Param("id") id: string, @Param("event") event: string, @Body() body: unknown): Promise<SystemView> {
    const { event: e, revision } = SaveEvent.parse(body);
    return this.change(req, id, revision, (b) => withEvent(b, e, event));
  }

  /** Any event's words, the copy's included. */
  @Put(":id/events/:event/phrase")
  @Needs({ roles: ["designer"], changes: true })
  async phrase(@Req() req: unknown, @Param("id") id: string, @Param("event") event: string, @Body() body: unknown): Promise<SystemView> {
    const { phrase, revision } = SetPhrase.parse(body);
    return this.change(req, id, revision, (b) => withPhrase(b, event, phrase));
  }

  private async change(req: unknown, id: string, revision: number, to: (b: Bundle) => { ok: true; bundle: Bundle } | { ok: false; problems: string[] }) {
    const s = await this.own(req, id);
    const next = to(opened(s.bundle));
    if (!next.ok) throw invalid(next.problems.join("\n"));
    return view(await this.repos.systems.change(s.ownerId, id, revision, { bundle: next.bundle as unknown as Record<string, unknown> }));
  }

  // ── V2: a rule from a sentence, its examples, the sandbox ──

  /** What a new rule on an event can use (Write a rule, from an event row). */
  @Get(":id/write")
  async start(@Req() req: unknown, @Param("id") id: string, @Query("when") when: string, @Query("who") who: string): Promise<RuleStart> {
    const s = await this.own(req, id);
    const scope = valuesInScope(s.bundle as unknown as Bundle, when, who);
    if (!scope) throw notFound("That isn't something that can happen in this system.");
    return { system: { id: s.id, name: s.name, revision: s.revision }, when, who, scope, phrase: phraseOf(s.bundle as unknown as Bundle, when) };
  }

  @Get(":id/rules/:rule")
  async rule(@Req() req: unknown, @Param("id") id: string, @Param("rule") rule: string): Promise<RuleView> {
    return ruleView(await this.own(req, id), rule);
  }

  /** A new rule: checked whole as the system loads, then its examples run (none yet). */
  @Post(":id/rules")
  @Needs({ roles: ["designer"], changes: true })
  async newRule(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<RuleView> {
    const { sentence, revision } = SaveRule.parse(body);
    const s = await this.own(req, id);
    const next = withRule(s.bundle as unknown as Bundle, sentence as Sentence);
    if (!next.ok) throw invalid(next.problems.join("\n"));
    return ruleView(await this.repos.systems.change(s.ownerId, id, revision, { bundle: next.bundle as unknown as Record<string, unknown> }), next.id);
  }

  @Put(":id/rules/:rule")
  @Needs({ roles: ["designer"], changes: true })
  async saveRule(@Req() req: unknown, @Param("id") id: string, @Param("rule") rule: string, @Body() body: unknown): Promise<RuleView> {
    const { sentence, revision } = SaveRule.parse(body);
    const s = await this.own(req, id);
    if (!writtenRules(s.bundle as unknown as Bundle).some((r) => r.id === rule)) throw notFound("There's no such rule among those you wrote.");
    const next = withRule(s.bundle as unknown as Bundle, sentence as Sentence, rule);
    if (!next.ok) throw invalid(next.problems.join("\n"));
    return ruleView(await this.repos.systems.change(s.ownerId, id, revision, { bundle: next.bundle as unknown as Record<string, unknown> }), rule);
  }

  /** An example of a rule, added (n left out) or changed; every example of the rule runs again. */
  @Post(":id/rules/:rule/examples")
  @Needs({ roles: ["designer"], changes: true })
  async addExample(@Req() req: unknown, @Param("id") id: string, @Param("rule") rule: string, @Body() body: unknown): Promise<RuleView> {
    return this.example(req, id, rule, body, undefined);
  }

  @Put(":id/rules/:rule/examples/:n")
  @Needs({ roles: ["designer"], changes: true })
  async changeExample(@Req() req: unknown, @Param("id") id: string, @Param("rule") rule: string, @Param("n") n: string, @Body() body: unknown): Promise<RuleView> {
    return this.example(req, id, rule, body, Number(n));
  }

  /** The sandbox: something made to happen to sample characters built from the system; nothing is kept. */
  @Post(":id/sandbox/happen")
  async happen(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<Happened> {
    const { given, event, with: fields } = Happen.parse(body);
    const b = (await this.own(req, id)).bundle as unknown as Bundle;
    const things = thingsFrom(b, given.map((g) => ({ ...g, health: g.health === undefined ? undefined : { max: Math.max(20, g.health), current: g.health, temporary: 0 } })));
    try {
      const r = happen(b, things, { event, with: fields });
      return { log: r.log, refused: r.rejected, things: things.map((t) => ({ name: t.name, values: { ...t.attributes }, health: t.health.current })) };
    } catch (e) {
      throw invalid(`That couldn't happen: ${(e as Error).message}`);
    }
  }

  private async example(req: unknown, id: string, rule: string, body: unknown, at: number | undefined) {
    const { example, revision } = SaveExample.parse(body);
    const s = await this.own(req, id);
    if (!writtenRules(s.bundle as unknown as Bundle).some((r) => r.id === rule)) throw notFound("There's no such rule among those you wrote.");
    const next = withExample(s.bundle as unknown as Bundle, { ...(ExampleBody.parse(example) as Example), rule }, at);
    if (!next.ok) throw invalid(next.problems.join("\n"));
    return ruleView(await this.repos.systems.change(s.ownerId, id, revision, { bundle: next.bundle as unknown as Record<string, unknown> }), rule);
  }

  private async own(req: unknown, id: string) {
    const s = await this.repos.systems.byId(signed(req).account.id, id);
    if (!s) throw notFound("There's no such system among yours.");
    return s;
  }
}

/** A written rule's view: its sentence and words, the script view, what's in scope, and its examples run now (failing first). */
function ruleView(s: StoredSystem, rule: string): RuleView {
  const b = s.bundle as unknown as Bundle;
  const r = writtenRules(b).find((x) => x.id === rule);
  if (!r?.written) throw notFound("There's no such rule among those you wrote.");
  const { written: w, ...raw } = r as typeof r & Record<string, unknown>;
  const written = w as Sentence;
  const examples = examplesOf(b, rule).map((example) => ({ example: example as never, result: runExample(b, example) }));
  return {
    system: { id: s.id, name: s.name, revision: s.revision }, id: rule, sentence: written as never, words: sentenceWords(written, phraseOf(b, written.when)), phrase: phraseOf(b, written.when),
    script: JSON.stringify(raw, null, 2), scope: valuesInScope(b, written.when, written.who)!,
    examples,
  };
}

export const V1_CONTROLLERS = [MySystemsController];
