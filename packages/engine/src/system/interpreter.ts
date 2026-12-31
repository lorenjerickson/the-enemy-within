/**
 * Dry run: a small interpreter for a system bundle (wanderlust.system-bundle/0.1). It loads the bundle's formulas and
 * rules, and runs rules on events: each event handled finds the rules whose `when` names it, binds their inputs from
 * the event's roles, works out `let`, checks `if`, and runs `then` or `else`. An event a step emits is handled at once,
 * with everything it leads to, before the next step runs (depth first), so a rule sees what its earlier steps caused;
 * the drain ends when none are left, within a depth cap. Each handled event is first passed to the host's `fold`, which
 * records what it changes (health, effects), the way a recorded event updates state.
 *
 * Expressions are the bundle's small language: JavaScript expression syntax plus `and`, `or`, `not` and `none`.
 * They are parsed and run by `expr.ts`, never compiled to JavaScript: an expression sees only the scope it is given
 * (formulas, the declared platform functions, a rule's inputs and lets), so a bundle from another server can't run code.
 */
import { compared } from "./comparisons.ts";
import { starting } from "./kinds.ts";
import { addDice, diceFrom, rollDice, rollEach, takeDice, throwDice } from "../dice.ts";
import { compile, ExprError } from "./expr.ts";
import { validateBundle } from "./validate.ts";
import { badEntry, badField, filled, isA } from "./maps.ts";
import { rounded, same, tidy } from "../numbers.ts";
import { isPlain } from "./area.ts";
import { feetBetween, pointAway, pointToward, positionOf } from "./position.ts";
import { runningRules } from "./rule-graph.ts";
/** As the rules have it: the condition's formula, or the words of one that's only here, and the very things it's given. `$app` is one of the app's own, by which, until it's there. */
export type Asked = { $asks: string; $expr?: string; $name: string; with: Record<string, unknown> };
/** Something that can be asked of one of an entity: what it carries, and nothing of how it's done. */
export type Command = { on: string; name: string; /** What it carries, in the order it was drawn. */ order: string[]; roles: Record<string, { kind: string; count: string }>; fields: Record<string, string> };

const nthOf = (value: unknown, cases: unknown[]) => (value == null ? -1 : cases.findIndex((c) => c != null && same(c, value)));

export type Bundle = {
  system: { id: string; version: string; requiresPlatform?: { functions?: Record<string, unknown>; events?: string[] } };
  kinds?: Record<string, unknown>;
  lists?: unknown; time?: unknown; round?: unknown; progression?: unknown; equipment?: unknown; moving?: unknown;
  dice?: { rollTypes?: Record<string, { result?: string }> };
  formulas: Record<string, { expr: string }>;
  events: Record<string, { roles: Record<string, { kind: string; count: string }>; fields: Record<string, unknown>; say?: unknown }>;
  rules: Rule[];
  /** What can be asked of its entities, by the row each is drawn as. */
  commands?: Record<string, Command>;
};
type Step = { /** One of several from the same signal: whether it runs is decided before any of them does. */ early?: true; /** Gives this command to `of`. */ give?: string; /** With `emit`: once everything that handles it is finished. */ handled?: Step[]; /** Why it's refused, worked out. */ because?: string; /** Someone's (`of`) place in the order of the encounter they're in: the highest is first. */ order?: string; /** With `change`: what a field holds from now on (under the key `at`, in a map), what a list has added, or what's taken out of it. */ put?: string; add?: string; drop?: string; at?: string; /** Has someone make a roll, and waits for it. */ request?: string; /** Has the platform move this thing `to` a position, by at most so many feet. */ move?: string; /** Has the platform end this action, or the one this thing is doing. */ interrupt?: string; change?: string; /** Whose value, when it isn't one of the rule's inputs. */ of?: string; by?: string; reject?: string; say?: string; emit?: string; with?: Record<string, string>; throw?: string; variant?: string; set?: string; to?: string; if?: string; forEach?: string; as?: string; do?: Step[];
  let?: Record<string, string>; save?: { who: string; attribute: string; dc: string; purpose?: string }; onPass?: Step[]; onFail?: Step[];
  /** F6c1: a save or check asked of whoever plays `who`: a player's character waits for its player (SaveRequested,
   * CheckRequested); anyone else is rolled now by the server (SaveRolled, CheckRolled). `source` names what asked. */
  "save?"?: { who: string; attribute: string; dc: string; purpose?: string; source?: string; blind?: string; skipIf?: string; mode?: string };
  spend?: string;
  "check?"?: { who: string; skill: string; purpose?: string; source?: string; blind?: string; mode?: string } };
type Rule = { id: string; /** A command's implementation, and whether it can be given. */ command?: true; available?: string; when: string | string[]; where?: string; each?: string; inputs: Record<string, { kind: string; from?: string | Record<string, string>; optional?: boolean }>; let?: Record<string, string>; if?: string; then?: Step[]; else?: Step[]; template?: boolean };
export type Event = { type: string; [field: string]: unknown };
type Scope = Record<string, unknown>;

/** What the platform gives a bundle: raw facts and mechanisms, nothing with game meaning. */
export type Platform = {
  modifiers: (c: unknown, kind: string) => any[]; // every modifier of a kind on a creature (from its effects and gear)
  worn: (c: unknown) => any[]; // the items it wears or holds
  sees: (viewer: unknown, target: unknown) => boolean; // raw sight
  /** F6c1: whether a player plays this creature (then its rolls wait for them). */
  played?: (c: unknown) => boolean;
  /** F6c3: a player's save total that came in for this source (then the step that asked it finishes), else undefined. */
  rolled?: (source: string) => number | undefined;
  [more: string]: unknown; // the other declared platform functions (isMelee, adjacent, creatures, unspent…)
};

/** A dice formula's terms ("3d8 + 2"): the sides of each die in order, and the number added. */
const termsOf = (formula: string) => {
  const terms = formula.replace(/\s/g, "").match(/[+-]?[^+-]+/g);
  if (!terms) throw new Error(`Not a dice formula: ${formula}`);
  return terms.map((t) => { const m = t.match(/^([+-]?)(?:(\d*)d(\d+)|(\d+))$/i); if (!m) throw new Error(`Not a dice formula: ${formula}`); return m; });
};
const diceOf = (formula: string) => termsOf(formula).flatMap((m) => (m[4] ? [] : Array.from({ length: Number(m[2] || 1) }, () => Number(m[3]))));
const plusOf = (formula: string) => termsOf(formula).reduce((a, m) => a + (m[4] ? (m[1] === "-" ? -1 : 1) * Number(m[4]) : 0), 0);

/** Something new, and each thing it starts with: who they are from now on, whatever changes about them. */
function born(thing: Record<string, unknown>): Record<string, unknown> {
  const go = (x: unknown): void => { if (!x || typeof x !== "object") return; if ("$is" in x && !isPlain(x.$is)) (x as Record<string, unknown>).$id = crypto.randomUUID(); for (const v of Object.values(x)) go(v); };
  go(thing);
  return thing;
}

/** A scope as a lookup: an unknown name is an error, never a global. */
const lookupIn = (scope: Scope) => (k: string) => {
  if (Object.prototype.hasOwnProperty.call(scope, k)) return scope[k];
  throw new ExprError(`unknown name "${k}"`);
};

/** A bundle that doesn't pass its checks: every problem, each naming where. */
export class BundleError extends Error {
  constructor(readonly problems: string[]) { super(`The system bundle has ${problems.length} problem${problems.length === 1 ? "" : "s"}:\n${problems.join("\n")}`); }
}

/** A rule's refusal: the rule, what it refuses, and the words (its `say`, filled in). */
export type Rejection = { rule: string; what: string; say: string };
/** What a dice formula came to. */
export type Rolled = ReturnType<typeof throwDice>;
/** Rolls that are in already, each by where it is in what an event led to. */
export type Came = Record<string, Rolled>;
/** A roll a rule has requested: which step's, what's rolled, and whose it is (whoever has them makes it), or the GM's. */
export type Awaited = { key: string; step: string; formula: string; who: { [k: string]: unknown } | null };
/**
 * Who's there to hear an event: a rule that goes for each of its entity's own runs for each of these that is one. `to`:
 * only for this one, by its token, and no rule that doesn't; or, when that's null, only the rules that don't.
 */
/** `hears`: those there to hear it; or "carried", when only what an event itself carries is there, and for the first one whoever it `also` happens to. */
export type Hearers = { hears?: { [k: string]: unknown }[] | "carried"; also?: { [k: string]: unknown }[]; to?: string | null };
export type Run = { events: Event[]; fired: string[]; unbound: string[]; rejected: Rejection | null; awaits?: Awaited[]; thrown?: Came };
/** Thrown where a total is needed that isn't in yet. */
class Waits {}
/** Thrown by a reject step, caught where the handling began: a refusal stops everything the event led to. */
class Rejected { constructor(readonly r: Rejection) {} } // unbound: rules that heard an event that doesn't carry their inputs

/** How many things a second's rules may set off, one after another, before they're taken to have no end. */
export const DEPTH_CAP = 50;
/** How many events one event or command may lead to in all before they're taken to have no end. */
export const EVENT_LIMIT = 5000;
/** Rules that set each other off without end. */
export class TooDeep extends Error {}

/** A change step's target, "character.resolve": the input, and the value it holds. */
export const splitChange = (path: string): [string, string] => { const i = path.indexOf("."); return [path.slice(0, i), path.slice(i + 1)]; };

export function loadSystem(bundle: Bundle, platform: Platform, opts: { limit?: number; fold?: (e: Event) => void } = {}) {
  const limit = opts.limit ?? EVENT_LIMIT, commands = bundle.commands ?? {};
  // The bundle is checked whole first: one that fails isn't loaded.
  const problems = validateBundle(bundle as never);
  if (problems.length) throw new BundleError(problems);
  // Platform functions the bundle may call (requiresPlatform.functions).
  const roll = (f: unknown) => (typeof f === "string" && f.trim() ? rollDice(f.replace(/^\+/, "")) : typeof f === "number" ? f : 0);
  const base: Scope = {
    floor: Math.floor, ceil: Math.ceil, min: (...a: number[]) => Math.min(...a.flat()), max: (...a: number[]) => Math.max(...a.flat()),
    sum: (xs: number[]) => xs.reduce((a, b) => a + b, 0), fold: <T, U>(init: U, xs: T[], f: (v: U, x: T) => U) => xs.reduce(f, init),
    clamp: (v: number, o: { min?: number; max?: number }) => Math.min(o.max ?? Infinity, Math.max(o.min ?? -Infinity, v)),
    roll, kept: (faces: number[], mode: string) => (mode === "advantage" ? Math.max(faces[0], faces[1]) : mode === "disadvantage" ? Math.min(faces[0], faces[1]) : faces[0]),
    lists: bundle.lists, time: bundle.time, round: bundle.round, progression: bundle.progression, equipment: bundle.equipment, moving: bundle.moving,
    filled, addDice, takeDice, diceFrom, positionOf, feetBetween, pointToward, pointAway,
    // Which entity a thing is: yes or no, and the thing as that entity, or nothing.
    // An If / else in a formula: which case a value is, or which of an enum's values. Nothing when it's none of them.
    caseOf_: (value: unknown, cases: unknown[] | string) => {
      if (typeof cases !== "string") { const n = nthOf(value, cases); return n < 0 ? null : n; }
      const all = (bundle as { lists?: Record<string, { values?: unknown }> }).lists?.[cases]?.values;
      return Array.isArray(all) && !all.includes(value) ? null : value ?? null;
    },
    // An Is set in a formula: the value as it is, or nothing.
    given_: (value: unknown) => value,
    // A Constant in a formula, so that it reads back as one and not as a value written on an input.
    constant_: (value: unknown) => value, words_: (value: unknown) => value,
    // The other side of a yes or no: yes whenever it isn't a yes.
    not_: (value: unknown) => !value,
    // One of the six comparisons, and an operand it passes on.
    rounded_: rounded, compared_: compared, operand_: (_op: string, a: unknown, b: unknown, i: number) => (i ? b : a),
    // What the condition a field holds answers now: yes, or no when there's none or something it asks about isn't there.
    asks_: (held: unknown) => {
      const c = held as Asked | undefined, given = c?.with && Object.values(c.with);
      if (!c?.$asks || given!.some((x) => x == null || (typeof x === "object" && "$app" in x))) return false;
      if (c.$expr === undefined) return !!(base[c.$asks] as (...a: unknown[]) => unknown)(...given!);
      const outer = lookupIn(base);
      return !!compile(c.$expr)((k) => (Object.prototype.hasOwnProperty.call(c.with, k) ? c.with[k] : outer(k)));
    },
    isA: (x: unknown, entity: string) => isA(bundle as never, x, entity), asA: (x: unknown, entity: string) => (isA(bundle as never, x, entity) ? x : null),
    ...platform,
  };
  // Formulas: "name(a, b)" → a function over the shared scope, so formulas can call each other.
  for (const [sig, f] of Object.entries(bundle.formulas)) {
    const m = sig.match(/^(\w+)\(([^)]*)\)$/);
    if (!m) continue;
    const params = m[2].split(",").map((p) => p.trim()).filter(Boolean), run = compile(f.expr), outer = lookupIn(base);
    base[m[1]] = (...args: unknown[]) => run((k) => { const i = params.indexOf(k); return i >= 0 ? args[i] : outer(k); });
  }
  const evaluate = (expr: string, scope: Scope) => compile(expr)(lookupIn(scope));
  /** Words with {expressions} in them, filled in. */
  const fill = (words: string, scope: Scope) => words.replace(/\{([^{}]+)\}/g, (_, x: string) => { const v = evaluate(x, scope); return v && typeof v === "object" && "name" in v ? String((v as { name: unknown }).name) : String(v ?? ""); });
  // Rules this interpreter can't run yet (an input "from" prose, or a step kind it doesn't know) are left out and listed.
  const KNOWN = new Set(["reject", "say", "if", "let", "forEach", "as", "do", "set", "to", "throw", "variant", "save", "save?", "check?", "spend", "onPass", "onFail", "emit", "with", "note", "change", "of", "by", "put", "add", "drop", "at", "move", "interrupt", "request", "order", "give", "because", "handled", "early"]);
  const why = (r: Rule): string | null => {
    for (const [n, i] of Object.entries(r.inputs)) for (const f of typeof i.from === "object" ? Object.values(i.from) : [i.from]) if (f && !/^\w+$/.test(f)) return `input ${n} from prose`;
    const bad = (ss: Step[] = []): string | null => { for (const s of ss) { const k = Object.keys(s).find((k) => !KNOWN.has(k)); if (k) return `step "${k}"`; const d = bad(s.do) ?? bad(s.onPass) ?? bad(s.onFail) ?? bad(s.handled); if (d) return d; } return null; };
    return bad(r.then) ?? bad(r.else);
  };
  // The rules drawn on the canvas run beside the written ones.
  const rules = [...bundle.rules, ...(runningRules(bundle) as Rule[])];
  const skipped = rules.flatMap((r) => { const w = why(r); return w ? [{ id: r.id, why: w }] : []; });
  const runnable = rules.filter((r) => !skipped.some((x) => x.id === r.id));
  const rulesFor = (type: string) => runnable.filter((r) => (Array.isArray(r.when) ? r.when : [r.when]).includes(type));

  const implementation = (command: string) => runnable.find((r) => r.command && r.when === command);
  /** Whether a command can be given now to this thing by this player: it has an implementation, and that says so. */
  const available = (command: string, self: unknown, player: unknown): boolean => {
    const r = implementation(command), choices = new Map<string, number>();
    if (!r) return false;
    if (!r.available) return true;
    return !!evaluate(r.available, { ...base, self_: self, player_: player, chosen_: (id: string, _: unknown[], value: unknown, cases: unknown[]) => { if (!choices.has(id)) choices.set(id, nthOf(value, cases)); return choices.get(id); } });
  };
  /** What an event or a command is called. */
  const called = (type: string) => commands[type]?.name ?? (bundle.events[type] as { phrase?: string } | undefined)?.phrase ?? type;
  /**
   * Does everything a step at a time without the computer's own stack growing with how long a chain gets: each thing that
   * leads to another waits here until that's finished.
   */
  type Work = Generator<Work, void, void>;
  const drive = (first: Work) => {
    const stack = [first];
    let failed: { e: unknown } | undefined;
    while (stack.length) {
      const top = stack.at(-1)!;
      try {
        const next = failed ? (() => { const { e } = failed; failed = undefined; return top.throw(e); })() : top.next();
        if (next.done) stack.pop(); else stack.push(next.value);
      } catch (e) { stack.pop(); failed = { e }; }
    }
    if (failed) throw failed.e;
  };

  /**
   * Handles one event and everything it leads to (depth first); returns every event in order. A roll a rule requests is
   * someone's to make: one that isn't in `came` yet is in `awaits`, and then nothing that's returned has happened: the
   * same event is handled again, from the start, once they're in. `thrown` is what was rolled here, to come back the same.
   */
  function handle(first: Event, came: Came = {}, { hears = [], also = [], to }: Hearers = {}): Run {
    const awaits: Awaited[] = [], thrownHere: Came = {};
    const out: Event[] = [], fired: string[] = [], unbound: string[] = [];
    function* emit(type: string, fields: Scope, depth: number, by: string, at: string): Work {
      const def = bundle.events[type];
      if (!def) throw new Error(`${by}: emits undeclared ${type}`);
      const ev: Event = { type, ...fields };
      for (const [role, spec] of Object.entries(def.roles)) if (spec.count !== "optional" && ev[role] == null) throw new Error(`${by}: ${type} role ${role} unfilled`);
      yield visit(ev, depth + 1, at);
    }
    function* visit(e: Event, depth: number, at: string): Work {
      if (out.length >= limit) throw new TooDeep(`“${called(first.type)}” led to more than ${limit.toLocaleString("en-US")} events, so it's taken to have no end and none of it happened. The last ones: ${out.slice(-6).map((x) => called(x.type)).join(" → ")}.`);
      const asked = commands[e.type];
      const bad = badEntry((asked ? { ...bundle, events: { [e.type]: { ...asked, drawn: true, phrase: asked.name } } } : bundle) as never, e);
      if (bad) throw new Rejected({ rule: e.type, what: e.type, say: bad });
      out.push(e);
      opts.fold?.(e);
      const only = depth ? undefined : to;
      for (const [r, self] of rulesFor(e.type).flatMap((r): [Rule, unknown][] => (!r.each ? (only ? [] : [[r, undefined]])
        : only === null ? [] : (hears === "carried" ? [...new Set([...Object.values(e), ...(depth ? [] : also)])] as { [k: string]: unknown }[] : hears).filter((x) => isA(bundle as never, x, r.each!) && (only === undefined || x.$token === only)).map((x) => [r, x])))) {
        // Every field and role the event declares is in scope (null when the event leaves it out).
        const decl = asked ?? bundle.events[e.type];
        const scope: Scope = { ...base, ...Object.fromEntries(Object.keys({ ...decl?.roles, ...decl?.fields }).map((k) => [k, null])), ...e };
        if (r.each) scope.self_ = self;
        if (r.available && !available(e.type, e.self_, e.player_)) throw new Rejected({ rule: r.id, what: e.type, say: `${asked!.name} can't be given now, or not by you.` });
        if (r.where && !evaluate(r.where, scope)) continue;
        let bound = true;
        for (const [name, i] of Object.entries(r.inputs)) {
          const from = typeof i.from === "object" ? i.from[e.type] : i.from, v = e[from ?? name];
          if (v === undefined && !i.optional) bound = false; // this event doesn't carry it: the rule can't run on it yet
          scope[name] = v;
        }
        if (!bound) { if (!unbound.includes(`${r.id} on ${e.type}`)) unbound.push(`${r.id} on ${e.type}`); continue; }
        for (const [k, x] of Object.entries(r.let ?? {})) scope[k] = evaluate(x, scope);
        const ok = r.if ? !!evaluate(r.if, scope) : true;
        const steps = ok ? r.then : r.else;
        if (!steps) continue;
        fired.push(r.id);
        // In what a command leads to, what a rule publishes waits for the whole of that rule.
        const queued = hears === "carried", later: (() => Work)[] = [];
        // What a drawn rule gives the rest of the system has none of a computer's own noise in it.
        const clean = <T,>(v: T): T => (r.id.startsWith("drawn:") ? tidy(v) : v);
        // A drawn rule's dice are thrown when something first needs them, once: for the event, or for each item they depend on.
        // Where each is in what this event led to is what it's known by, so it's the same one when it's all handled again.
        const firing = `${at}>${r.id}${r.each ? "@" + (self as { $token?: string }).$token : ""}`;
        type Thrown = { as: string; at: string; totals: Map<string, number>; made: Map<string, object> }[];
        const roller = (within: Thrown) => (id: string, items: string, formula: unknown) => {
          const own = within.findLast((w) => !w.as || items.split(" ").includes(w.as))!, { totals } = own;
          if (!totals.has(id)) {
            const key = `${firing}${own.at}/${id}`, { total, ...how } = came[key] ?? (thrownHere[key] = throwDice(formula));
            totals.set(id, total);
            drive(visit({ type: "DiceRolled", ...how, total, by: r.id }, depth + 1, key));
          }
          return totals.get(id)!;
        };
        /** A new thing of an entity, once for what it's made with: what it starts with, and what it's given. */
        const creator = (within: Thrown) => (id: string, items: string, entity: string, given: unknown[]) => {
          const own = within.findLast((w) => !w.as || items.split(" ").includes(w.as))!, had = own.made.get(id);
          if (had) return had;
          const kinds = (bundle.kinds ?? {}) as Record<string, { name?: string }>, made = born({ $is: entity, ...starting(kinds as never, entity) });
          for (let i = 0; i < given.length; i += 2) {
            const field = String(given[i]), what = clean(given[i + 1]) ?? undefined;
            if (what === undefined) continue;
            const bad = badField(bundle as never, entity, field, what);
            if (bad) throw new Rejected({ rule: r.id, what: field, say: bad });
            made[field] = Array.isArray(what) ? [...what] : what;
          }
          own.made.set(id, made);
          return made;
        };
        const requester = (within: Thrown) => (id: string, items: string, formula: unknown, who: unknown) => {
          const own = within.findLast((w) => !w.as || items.split(" ").includes(w.as))!, key = `${firing}${own.at}/${id}`;
          if (!came[key]) {
            if (!awaits.some((a) => a.key === key)) awaits.push({ key, step: id, formula: addDice([formula]), who: (who ?? null) as Awaited["who"] });
            throw new Waits();
          }
          return roller(within)(id, items, formula);
        };
        /** Does what it can: what needs a roll that isn't in yet, and what comes after that, waits. */
        function* upTo(go: () => Work): Work { try { yield go(); } catch (e) { if (!(e instanceof Waits)) throw e; } }
        const thrown = new Map<Scope, Thrown>(), top: Thrown = [{ as: "", at: "", totals: new Map(), made: new Map() }];
        thrown.set(scope, top);
        scope.rolled = roller(top);
        scope.requested = requester(top);
        scope.created_ = creator(top);
        // Which case a value is, the first that's the same: found once for each of the items it depends on.
        const choices: { id: string; items: unknown[]; nth: number }[] = [];
        scope.chosen_ = (id: string, items: unknown[], value: unknown, cases: unknown[]) => {
          let made = choices.find((c) => c.id === id && c.items.every((x, i) => x === items[i]));
          if (!made) choices.push(made = { id, items, nth: nthOf(value, cases) });
          return made.nth;
        };
        const run = function* (steps: Step[], here: Scope, at: string): Work {
          // Those from one signal all see things as they were when it came, whichever was drawn first. One that needs a roll waits for its turn.
          const decided = new Map<Step, boolean>();
          if (queued) for (const s of steps) if (s.early) try { decided.set(s, !!evaluate(s.if!, here)); } catch (e) { if (!(e instanceof Waits)) throw e; }
          for (const [n, s] of steps.entries()) {
            const spot = `${at}.${n}`;
            if (s.if && !(decided.get(s) ?? evaluate(s.if, here))) continue;
            let waits = false; // F6c3: a save waiting for its player: the rest of this step runs when it's rolled
            if (s.forEach) { for (const [i, x] of (evaluate(s.forEach, here) as unknown[]).entries()) {
              const inner: Scope = { ...here, [s.as!]: x }, own: Thrown = [...thrown.get(here)!, { as: s.as!, at: `${spot}:${i}`, totals: new Map(), made: new Map() }];
              thrown.set(inner, own);
              inner.rolled = roller(own);
              inner.requested = requester(own);
              inner.created_ = creator(own);
              yield upTo(() => run(s.do ?? [], inner, `${spot}:${i}`));
            } continue; }
            if (s.do) { yield upTo(() => run(s.do!, here, spot)); continue; }
            if (s.request) { evaluate(s.request, here); continue; }
            for (const [k, x] of Object.entries(s.let ?? {})) here[k] = evaluate(x, here);
            if (s.reject) throw new Rejected({ rule: r.id, what: s.reject, say: s.because ? String(evaluate(s.because, here)) : s.say ? fill(s.say, here) : "" });
            if (s.set) here[s.set] = evaluate(s.to!, here);
            if (s.throw) here.thrown = { faces: [roll("1d20"), roll("1d20")] }; // d20Test: two dice, every mode
            if (s.save) {
              // A save the server rolls now: a d20 test, recorded as SaveRolled, then onPass or onFail.
              const who = evaluate(s.save.who, here), attribute = evaluate(s.save.attribute, here) as string, dc = evaluate(s.save.dc, here) as number;
              const faces = [roll("1d20"), roll("1d20")], total = (base.saveTotal as (...a: unknown[]) => number)(who, attribute, faces);
              here.saved = total >= dc; here.saveTotal = total;
              yield emit("SaveRolled", { subject: who, attribute, dc, faces, mode: (base.combineModes as (m: unknown) => string)((base.rollModes as (...a: unknown[]) => unknown)(who, "save:" + attribute)), total, purpose: s.save.purpose ? evaluate(s.save.purpose, here) : null }, depth, r.id, firing + spot);
              yield run((here.saved ? s.onPass : s.onFail) ?? [], here, spot);
            }
            const ask = s["save?"], check = s["check?"];
            if (ask && ask.skipIf && evaluate(ask.skipIf, here)) { here.saved = false; here.saveTotal = null; } // no save: all of it
            else if (ask) {
              // F6c1 (the old app's roll requests): a player's character's save waits for them; the server rolls the rest.
              const who = evaluate(ask.who, here), attribute = evaluate(ask.attribute, here) as string, dc = evaluate(ask.dc, here) as number;
              const purpose = ask.purpose ? evaluate(ask.purpose, here) : "", source = ask.source ? evaluate(ask.source, here) : null, blind = ask.blind ? !!evaluate(ask.blind, here) : false;
              // F6c2 (Loren): the GM's mode when they chose one; else the system's, from what grants it.
              const given = ask.mode ? evaluate(ask.mode, here) : null;
              const mode = given ? String(given) : (base.combineModes as (m: unknown) => string)((base.rollModes as (...a: unknown[]) => unknown)(who, "save:" + attribute));
              // F6c3 (the old hazardRolled): the player's roll come in for this source: the step finishes with it.
              const came = source !== null ? platform.rolled?.(String(source)) : undefined;
              if (typeof came === "number") {
                here.saved = came >= dc; here.saveTotal = came;
                yield run((here.saved ? s.onPass : s.onFail) ?? [], here, spot);
              } else if (platform.played?.(who)) { yield emit("SaveRequested", { subject: who, attribute, dc, purpose, source, blind, mode }, depth, r.id, firing + spot); waits = true; }
              else {
                const faces = [roll("1d20"), roll("1d20")], total = (base.saveTotal as (...a: unknown[]) => number)(who, attribute, faces);
                here.saved = total >= dc; here.saveTotal = total;
                yield emit("SaveRolled", { subject: who, attribute, dc, faces, mode, purpose, source, blind }, depth, r.id, firing + spot);
                yield run((here.saved ? s.onPass : s.onFail) ?? [], here, spot);
              }
            }
            if (check) {
              const who = evaluate(check.who, here), skill = evaluate(check.skill, here) as string;
              const purpose = check.purpose ? evaluate(check.purpose, here) : "", source = check.source ? evaluate(check.source, here) : null, blind = check.blind ? !!evaluate(check.blind, here) : false;
              const given = check.mode ? evaluate(check.mode, here) : null;
              const mode = given ? String(given) : (base.combineModes as (m: unknown) => string)((base.rollModes as (...a: unknown[]) => unknown)(who, skill));
              if (platform.played?.(who)) yield emit("CheckRequested", { subject: who, skill, mode, purpose, source, blind, after: "now" }, depth, r.id, firing + spot);
              else yield emit("CheckRolled", { subject: who, skill, faces: [roll("1d20"), roll("1d20")], mode, purpose, source, blind }, depth, r.id, firing + spot);
            }
            // F6c3: spend a creature's resource (its reaction): the platform keeps what's spent.
            if (s.spend && !waits) (platform.spend as ((c: unknown, what: string) => void) | undefined)?.(here.subject ?? here.holder, s.spend);
            // V2 (Loren, 2026-12-22: "Yes"): the platform's own step: a thing's value changed, as ValueChanged, which the
            // platform folds (it keeps a thing's values); the words players see ride on it.
            const how = (["put", "add", "drop"] as const).find((k) => s[k] !== undefined);
            if (s.change && how && !waits) {
              const thing = evaluate(s.of!, here) as Record<string, unknown> | undefined, what = evaluate(s[how]!, here) ?? null, at = s.at === undefined ? undefined : String(evaluate(s.at, here));
              // It has to be something the field can hold, where it's put: otherwise the whole of it is refused.
              const bad = thing && what !== null && typeof thing.$is === "string" ? badField(bundle as never, thing.$is, s.change, how === "put" ? (at === undefined ? what : { [at]: what }) : [what]) : undefined;
              if (bad) throw new Rejected({ rule: r.id, what: s.change, say: bad });
              if (thing) yield visit({ type: "ValueChanged", thing, value: s.change, how, what, ...(at === undefined ? {} : { at }), by: r.id }, depth + 1, firing + spot);
            } else if (s.change && !waits) {
              const [who, value] = s.of ? ["", s.change] : splitChange(s.change);
              const thing = (s.of ? evaluate(s.of, here) : here[who]) as { attributes?: Record<string, number> } & Record<string, unknown>;
              const was = thing?.attributes?.[value] ?? thing?.[value], set = s.to !== undefined ? evaluate(s.to, here) : undefined;
              const from = typeof set === "boolean" ? !!was : Number(was ?? 0);
              const to = typeof set === "boolean" ? set : s.to !== undefined ? Number(set) : Number(from) + Number(evaluate(s.by ?? "0", here));
              yield visit({ type: "ValueChanged", thing, value, from, to: clean(to), ...(set === undefined ? { added: Number(to) - Number(from) } : {}), told: s.say ? fill(s.say, here) : null, by: r.id }, depth + 1, firing + spot);
            }
            // A command, for the platform to carry out: getting there, by which way and how far it can, is the platform's.
            // A limit that's connected but comes to nothing (no such speed) isn't "no limit": nothing is asked.
            if (s.move) {
              const thing = evaluate(s.move, here), to = evaluate(s.to!, here), atMost = s.by === undefined ? null : evaluate(s.by, here) ?? null;
              if (thing && to && (s.by === undefined || atMost !== null)) yield visit({ type: "MoveAsked", thing, to, atMost: clean(atMost), by: r.id }, depth + 1, firing + spot);
            }
            if (s.interrupt) {
              const action = evaluate(s.interrupt, here);
              if (action) yield visit({ type: "InterruptAsked", action, by: r.id }, depth + 1, firing + spot);
            }
            if (s.order) {
              const thing = evaluate(s.of!, here), order = clean(evaluate(s.order, here));
              if (thing && typeof order === "number") yield visit({ type: "OrderAsked", thing, order, by: r.id }, depth + 1, firing + spot);
            }
            if (s.give) {
              const self_ = evaluate(s.of!, here);
              if (!isA(bundle as never, self_, commands[s.give]!.on)) continue; // nobody to ask
              yield visit({ type: s.give, self_, player_: first.player_ ?? null, ...Object.fromEntries(Object.entries(s.with ?? {}).map(([k, x]) => [k, clean(evaluate(x, here))])) }, depth + 1, firing + spot);
            }
            if (s.emit && !waits) {
              const what = s.emit, carried = Object.fromEntries(Object.entries(s.with ?? {}).map(([k, x]) => [k, clean(evaluate(x, here))]));
              const deliver = function* (): Work {
                const before = awaits.length;
                yield emit(what, carried, depth, r.id, firing + spot);
                // A roll one of them needs isn't in: they aren't finished.
                if (s.handled && awaits.length === before) yield upTo(() => run(s.handled!, here, spot + "h"));
              };
              if (queued) later.push(deliver); else yield deliver();
            }
          }
        };
        yield upTo(() => run(steps, scope, ""));
        // What it published is heard once all of it is done, in the order it was published.
        for (const deliver of later) yield deliver();
      }
    }
    try {
      drive(visit(first, 0, ""));
    } catch (e) {
      if (e instanceof Rejected) return { events: out, fired, unbound, rejected: e.r };
      throw e;
    }
    return { events: out, fired, unbound, rejected: null, ...(awaits.length ? { awaits } : {}), ...(awaits.length || Object.keys(thrownHere).length ? { thrown: thrownHere } : {}) };
  }
  /**
   * A roll of one of the system's roll types: the platform throws the formula's dice (each face kept, signed as the
   * formula has it), and the roll type's `result` reads them. `faces` given: dice already thrown, read again.
   */
  function rollType(name: string, formula: string, faces?: number[], mode: string = "normal"): { dice: { sides: number; value: number }[]; plus: number; total: number } {
    const t = bundle.dice?.rollTypes?.[name];
    if (!t?.result) throw new Error(`The system has no roll type ${name}.`);
    const thrown = faces ? { dice: diceOf(formula).map((sides, i) => ({ sides, value: faces[i] ?? 0 })), plus: plusOf(formula) } : rollEach(formula);
    const total = Number(evaluate(t.result, { ...base, faces: thrown.dice.map((d) => d.value), plus: thrown.plus, mode, bonus: 0 }));
    return { dice: thrown.dice, plus: thrown.plus, total };
  }
  // V2: an event's words, filled over the system's formulas and the event (a thing by its name).
  const words = (w: string, e: Event) => { const d = bundle.events[e.type]; return fill(w, { ...base, ...Object.fromEntries(Object.keys({ ...d?.roles, ...d?.fields }).map((k) => [k, null])), ...e }); };
  return { handle, words, skipped, available, called, /** Whether any rule goes for each of those that hear its event. */ toEach: runnable.some((r) => r.each), rollType, formula: (name: string) => base[name] as (...a: unknown[]) => any, lists: bundle.lists as any };
}
