/**
 * Checks a system bundle whole, before anything runs. A bundle that fails isn't loaded; the problems name where.
 *
 * - every emitted event is declared, and every role it needs is filled;
 * - every rule listens for a declared event (the system's or the platform's);
 * - every input kind exists (the system's kinds, or `creature`);
 * - every expression parses (formulas, rules and roll types' results);
 * - every name an expression uses is known where it is used: a formula's parameters, the system's formulas, the
 *   platform functions the bundle declares under `requiresPlatform.functions`, and, in a rule, the fields and roles of
 *   the events it hears, its inputs, its lets and what its steps set (`thrown` after a throw, `saved` and `saveTotal`
 *   after a save, a forEach's `as` inside it), and the bundle's own data (`lists`, `time`, `round`, `progression`, `equipment`, `moving`).
 */
import { freeNames, parse } from "./expr.ts";
import { runningRules } from "./rule-graph.ts";

type Step = { give?: string; because?: string; handled?: Step[]; put?: string; add?: string; drop?: string; at?: string; move?: string; order?: string; interrupt?: string; request?: string; change?: string; of?: string; by?: string; reject?: string; say?: string; emit?: string; with?: Record<string, string>; throw?: string; set?: string; to?: string; if?: string; forEach?: string; as?: string; do?: Step[];
  let?: Record<string, string>; save?: Record<string, string>; "save?"?: Record<string, string>; "check?"?: Record<string, string>; onPass?: Step[]; onFail?: Step[] };
type Rule = { command?: true; available?: string; id: string; when: string | string[]; where?: string; each?: string; inputs: Record<string, { kind: string }>; let?: Record<string, string>; if?: string; then?: Step[]; else?: Step[] };
type BundleLike = {
  system: { requiresPlatform?: { functions?: Record<string, unknown>; events?: string[] } };
  kinds?: Record<string, unknown>;
  formulas: Record<string, { expr: string }>;
  dice?: { rollTypes?: Record<string, { result?: string }> };
  events: Record<string, { roles: Record<string, { count: string }>; fields: Record<string, unknown> }>;
  rules: Rule[];
};

/** Names the interpreter itself gives every expression: the dice functions it runs, and the bundle's own data. */
export const INTERPRETER_NAMES = ["asks_", "rolled", "requested", "created_", "chosen_", "caseOf_", "given_", "constant_", "words_", "rounded_", "compared_", "operand_", "not_", "filled", "addDice", "takeDice", "diceFrom", "roll", "kept", "lists", "time", "round", "progression", "equipment", "moving", "isA", "asA", "positionOf", "feetBetween", "pointToward", "pointAway"];

/** The platform functions a bundle declares: "name(args)" keys, or bare names in a list. */
export function declaredPlatformFunctions(b: BundleLike): string[] {
  const out: string[] = [];
  for (const group of Object.values(b.system.requiresPlatform?.functions ?? {})) {
    const names = Array.isArray(group) ? group : group && typeof group === "object" ? Object.keys(group) : [];
    for (const n of names) { const m = /^(\w+)/.exec(String(n)); if (m) out.push(m[1]); }
  }
  return out;
}

export function validateBundle(b: BundleLike): string[] {
  const problems: string[] = [];
  const formulaNames = Object.keys(b.formulas).map((sig) => /^(\w+)/.exec(sig)?.[1] ?? sig);
  const global = new Set([...formulaNames, ...declaredPlatformFunctions(b), ...INTERPRETER_NAMES]);
  const platformEvents = new Set(b.system.requiresPlatform?.events ?? []);
  const kinds = new Set([...Object.keys(b.kinds ?? {}), "creature"]);

  const check = (where: string, src: unknown, known: ReadonlySet<string>) => {
    if (typeof src !== "string") return;
    try {
      const unknown = [...freeNames(parse(src))].filter((n) => !known.has(n) && !global.has(n));
      if (unknown.length) problems.push(`${where}: unknown name${unknown.length > 1 ? "s" : ""} ${unknown.map((n) => `"${n}"`).join(", ")} in ${src}`);
    } catch (e) {
      problems.push(`${where}: doesn't parse (${(e as Error).message}): ${src}`);
    }
  };

  // V3: an event's owner is one of its roles; a role names a kind there is.
  for (const [name, e] of Object.entries(b.events)) {
    const owner = (e as { owner?: string }).owner;
    if (owner !== undefined && !(owner in e.roles)) problems.push(`event ${name}: its owner "${owner}" isn't one of its roles`);
    for (const [r, spec] of Object.entries(e.roles)) { const k = (spec as { kind?: string }).kind; if (k && !kinds.has(k) && !k.startsWith("platform:")) problems.push(`event ${name}: role ${r} names no kind "${k}"`); }
  }
  // V3: a field that links to another kind names one there is.
  const BUILT = /^(int|text|bool|enum|list<|map<|\{)/;
  for (const [kid, k] of Object.entries((b.kinds ?? {}) as Record<string, { fields?: Record<string, { type?: string; link?: boolean }> }>))
    for (const [fname, f] of Object.entries(k.fields ?? {})) if (f.link && f.type && !BUILT.test(f.type) && !kinds.has(f.type)) problems.push(`kind ${kid}: field ${fname} links to no kind "${f.type}"`);

  for (const [sig, f] of Object.entries(b.formulas)) {
    const m = /^(\w+)\(([^)]*)\)$/.exec(sig);
    if (!m) { problems.push(`formula ${sig}: not written name(params)`); continue; }
    check(`formula ${m[1]}`, f.expr, new Set(m[2].split(",").map((p) => p.trim()).filter(Boolean)));
  }

  // A roll type's result reads the faces thrown, the formula's number added, the mode and a bonus.
  for (const [n, t] of Object.entries(b.dice?.rollTypes ?? {})) check(`roll type ${n}`, t.result, new Set(["faces", "plus", "mode", "bonus"]));

  const events: BundleLike["events"] = { ...b.events, ...(b as { commands?: BundleLike["events"] }).commands };
  for (const r of [...b.rules, ...(runningRules(b) as BundleLike["rules"])]) {
    const whens = Array.isArray(r.when) ? r.when : [r.when];
    const heard = new Set<string>(["type"]); // the event's own type is always in scope
    for (const w of whens) {
      const e = events[w];
      if (e) for (const k of [...Object.keys(e.roles), ...Object.keys(e.fields)]) heard.add(k);
      else if (!platformEvents.has(w)) problems.push(`${r.id}: listens for undeclared ${w}`);
    }
    // A platform event's fields aren't declared in the bundle: a rule on one may use any name it carries, so only
    // the rule's own names are checked there.
    const open = whens.some((w) => !events[w]);
    for (const [n, i] of Object.entries(r.inputs)) if (!kinds.has(i.kind)) problems.push(`${r.id}: input ${n} kind ${i.kind} unknown`);
    const at = (where: string, src: unknown, names: Set<string>) => (open ? checkOpen(`${r.id}.${where}`, src) : check(`${r.id}.${where}`, src, names));
    const checkOpen = (where: string, src: unknown) => { if (typeof src === "string") try { parse(src); } catch (e) { problems.push(`${where}: doesn't parse (${(e as Error).message}): ${src}`); } };

    at("where", r.where, heard);
    const names = new Set([...heard, ...Object.keys(r.inputs), ...(r.each || r.command ? ["self_"] : []), ...(r.command ? ["player_"] : [])]);
    at("available", r.available, new Set(["self_", "player_"]));
    for (const [k, x] of Object.entries(r.let ?? {})) { at(`let.${k}`, x, names); names.add(k); }
    at("if", r.if, names);
    const steps = (path: string, ss: Step[] | undefined, names: Set<string>) => {
      for (const [i, s] of (ss ?? []).entries()) {
        const p = `${path}[${i}]`;
        at(`${p}.if`, s.if, names);
        if (s.forEach) { at(`${p}.forEach`, s.forEach, names); steps(`${p}.do`, s.do, new Set([...names, ...(s.as ? [s.as] : [])])); continue; }
        if (s.do) { steps(`${p}.do`, s.do, names); continue; }
        for (const [k, x] of Object.entries(s.let ?? {})) { at(`${p}.let.${k}`, x, names); names.add(k); }
        if (s.set) { at(`${p}.to`, s.to, names); names.add(s.set); }
        if (s.throw) names.add("thrown");
        const save = s.save ?? s["save?"]; // save? : a save only when its skipIf doesn't hold, asked of a player (F6c1)
        const check = s["check?"]; // check? : a check asked of whoever plays the creature (F6c1)
        if (check) for (const [k, x] of Object.entries(check)) at(`${p}.check.${k}`, x as string, names);
        if (save) {
          for (const [k, x] of Object.entries(save)) if (k !== "skipIf") at(`${p}.save.${k}`, x, names);
          names.add("saved"); names.add("saveTotal");
          steps(`${p}.onPass`, s.onPass, new Set(names)); steps(`${p}.onFail`, s.onFail, new Set(names));
        }
        // A refusal's words: each {expression} in them is checked like any other.
        if (s.reject && s.say) for (const m of s.say.matchAll(/\{([^{}]+)\}/g)) at(`${p}.say`, m[1], names);
        // V2: a change step names an input and a number its kind holds (an attribute, or an int field).
        if (s.change) {
          const i = s.change.indexOf("."), who = s.change.slice(0, i), value = s.change.slice(i + 1);
          const input = r.inputs[who], kind = input && (b.kinds as Record<string, { fields?: Record<string, { type?: string }> } | undefined>)?.[input.kind === "creature" ? "character" : input.kind];
          const attrs = (((b as unknown as { lists?: Record<string, { values?: string[] }> }).lists)?.attribute?.values ?? []);
          if (s.of) at(`${p}.of`, s.of, names); // a drawn rule's: the field was chosen from the ones it has
          else if (i < 1 || !input) problems.push(`${r.id}: change ${s.change}: "${who}" isn't one of the rule's inputs`);
          else if (!attrs.includes(value) && kind?.fields?.[value]?.type !== "int") problems.push(`${r.id}: change ${s.change}: a ${input.kind} holds no number "${value}"`);
          const held = [s.put, s.add, s.drop].filter((x) => x !== undefined);
          if (s.to === undefined && s.by === undefined && !held.length) problems.push(`${r.id}: change ${s.change}: says neither by how much nor to what`);
          at(`${p}.by`, s.by, names); at(`${p}.to`, s.to, names); at(`${p}.at`, s.at, names); for (const x of held) at(`${p}.put`, x, names);
          if (s.say) for (const m of s.say.matchAll(/\{([^{}]+)\}/g)) at(`${p}.say`, m[1], names);
        }
        if (s.move) { at(`${p}.move`, s.move, names); at(`${p}.to`, s.to, names); at(`${p}.by`, s.by, names); }
        at(`${p}.interrupt`, s.interrupt, names);
        if (s.order) { at(`${p}.order`, s.order, names); at(`${p}.of`, s.of, names); }
        at(`${p}.request`, s.request, names);
        at(`${p}.because`, s.because, names);
        if (s.give) { at(`${p}.of`, s.of, names); for (const [k, x] of Object.entries(s.with ?? {})) at(`${p}.with.${k}`, x, names); }
        steps(`${p}.handled`, s.handled, new Set(names));
        if (s.emit) {
          const e = b.events[s.emit];
          if (!e) problems.push(`${r.id}: emits undeclared ${s.emit}`);
          else for (const [role, spec] of Object.entries(e.roles)) if (spec.count !== "optional" && !(s.with && role in s.with)) problems.push(`${r.id}: ${s.emit} role ${role} unfilled`);
          for (const [k, x] of Object.entries(s.with ?? {})) at(`${p}.with.${k}`, x, names);
        }
      }
    };
    steps("then", r.then, new Set(names));
    steps("else", r.else, new Set(names));
  }
  return problems;
}
