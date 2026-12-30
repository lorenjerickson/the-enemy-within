/**
 * A rule drawn on the canvas, as the steps the engine already runs. The drawing is the only stored definition: this
 * reads it each time the system loads. A drawing that can't run yet stays a draft, and says which block is in the way.
 *
 * A signal says what comes next, and values are worked out when a step needs them. A step that uses an item of a For
 * each, or follows one that does, runs once for every item; what follows its "done" runs after the last. A Collect
 * brings what a For each comes to back together as one list. A yes or no can also say what comes next: the step it's
 * connected to runs when it's yes.
 */
import { comparisonCalled, isIn } from "./comparisons.ts";
import { isDice } from "../dice.ts";
import { numbered, type RoundTo } from "../numbers.ts";
import { AREA_PARTS } from "./area.ts";
import { LINE_PARTS } from "./line.ts";
import { lineage, onAMap, PLACE, POSITION } from "./kinds.ts";
import { mapInWords, oneOfWords } from "./maps.ts";
import { changedEvent } from "./platform.ts";
import { keyOf, phraseOf } from "./phrases.ts";
import { answersOf, ENDS, OR_DEFAULT, picksOf, stepTitle, TESTS, YES } from "./value-steps.ts";

type Port = { id: string; name: string; type: string; group: string; fieldType?: { kind: string }; app?: true; ref?: string; event?: string; pick?: string; property?: { via?: string; field: string; part?: string } };
type Card = { id: string; name: string; kind: string; kindOf?: string; operation?: string; rule?: string; condition?: string; filter?: string; formula?: string; filterBy?: string; each?: boolean; number?: number; dice?: string; said?: string | boolean; inclusive?: boolean; round?: RoundTo; isa?: string; math?: string;
  mutation?: { owner: string; field: string; way: string; value: number | boolean }; enum?: string; pick?: string; publish?: { entity: string; event: string }; command?: { entity: string; command: string }; rows: Port[] };
type Wire = { source: string; sourceHandle: string; target: string; targetHandle: string };
type Event = { on?: string; comes?: string; roles: Record<string, { kind: string; count: string }>; fields: Record<string, unknown> };
type Step = { /** One of several from the same signal: whether it runs is decided before any of them does. */ early?: true; give?: string; reject?: string; because?: string; handled?: Step[]; request?: string; interrupt?: string; order?: string; if?: string; do?: Step[]; forEach?: string; as?: string; emit?: string; with?: Record<string, string>; change?: string; of?: string; by?: string; to?: string; move?: string };
const DICE = "Dice formula";
/** What a value or a step needs around it: the For eachs whose item it uses, outermost first, and what has to be true. */
type Needs = { loops: Card[]; guards: string[] };
type Compiled = { id: string; name: string; when: string; /** It runs once for each of this entity's own that hears the event, as `self_`. */ each?: string; /** A command's: whether it can be given now, by whom it's given (`player_`), of what it's asked (`self_`). */ command?: true; available?: string; inputs: Record<string, { kind: string; optional?: boolean }>; then: Step[] };
type Kinds = Record<string, { kindOf?: string; stands?: string; name?: string; fields?: Record<string, { row?: string }> } | undefined>;
type Drawn = { kinds?: Kinds; events: Record<string, Event>; commands?: Record<string, Event & { on: string; name: string }>; diagram?: { cards?: Card[]; wires?: Wire[] } };

/** A drawn rule: what it runs as, or the block that keeps it a draft and why. */
export type DrawnRule = { card: string; name: string } & ({ rule: Compiled; /** It runs, but not the way it may look. */ note?: string } | { problem: { card: string; words: string } });

/** The input of a command's implementation that says who can give it, and when. */
export const AVAILABLE = "available when";
class Draft { constructor(readonly card: Card, readonly words: string) {} }
const quoted = (words: string) => `'${words.replace(/[\\']/g, "\\$&")}'`;
const title = (c: Card) => (c.operation && (!c.name || c.name === c.operation) ? stepTitle(c.operation, c.math) : c.name || "This step");

export function drawnRules(b: object): DrawnRule[] {
  const { kinds = {}, commands = {} } = b as Drawn, events: Record<string, Event> = { ...(b as Drawn).events, ...commands }, diagram = numbered((b as Drawn).diagram);
  const cards = new Map((diagram?.cards ?? []).map((c) => [c.id, c])), wires = diagram?.wires ?? [];
  const port = (c: Card | undefined, id: string, group: string) => c?.rows.find((r) => r.id === id && r.group === group);
  /** The system's event that an entity's "Publishes" row stands for, by the words both use. */
  const eventOf = (entity: string | undefined, row: string | undefined) => {
    const words = port(cards.get(entity ?? ""), row ?? "", "Publishes")?.name;
    return { words, name: words === undefined ? undefined : events[row!] ? row : Object.keys(events).find((n) => phraseOf(b, n) === words) };
  };

  /** The same type, or a kind of it, or one of the several it can be. */
  const goes = (out: string, taken: string): boolean => {
    const any = oneOfWords(taken);
    if (any) return (oneOfWords(out) ?? [out]).every((o) => any.some((t) => goes(o, t)));
    if (out.endsWith("[]") && taken.endsWith("[]")) return goes(out.slice(0, -2), taken.slice(0, -2));
    const of = [...cards.values()].find((c) => c.kind === "entity" && c.name === out);
    return out === taken || (!!of && lineage((id) => cards.get(id)?.kindOf, of.id).some((id) => cards.get(id)?.name === taken));
  };

  /** The type of what's connected to an input. */
  const typeAt = (c: Card, input: Port) => { const w = wires.find((w) => w.target === c.id && w.targetHandle === input.id); return w && port(cards.get(w.source), w.sourceHandle, "Outputs")?.type; };

  /** The word the engine reads a field by. */
  const keyFor = (row: string, by: Card) => {
    for (const k of Object.values(kinds)) for (const [key, f] of Object.entries(k?.fields ?? {})) if (f.row === row) return key;
    const card = [...cards.values()].find((c) => c.rows.some((r) => r.id === row)), name = card?.rows.find((r) => r.id === row)?.name ?? "", key = keyOf(name);
    if (card && key && kinds[card.id]?.fields?.[key]) return key;
    throw new Draft(by, card ? `${card.name}'s ${name} can't be used in a rule yet.` : `Choose what ${title(by)} uses again.`);
  };

  const asksIt = (row: string) => [...cards.values()].some((c) => c.kind === "entity" && c.rows.some((r) => r.id === row && r.fieldType?.kind === "condition"));

  return [...cards.values()].filter((c) => c.rule).map((handler): DrawnRule => {
    const name = title(handler);
    try {
      const binding = [...cards.values()].flatMap((c) => c.rows).find((r) => r.id === handler.rule);
      const command = binding?.group === "Commands" ? binding : undefined;
      const when = command ? { words: command.name, name: commands[command.id] ? command.id : undefined } : eventOf(binding?.ref, binding?.event);
      if (command && !when.name) throw new Draft(handler, `“${when.words}” carries something this system doesn't have yet.`);
      if (!when.name) throw new Draft(handler, `“${when.words ?? "Its event"}” isn't something that happens in this system yet.`);
      const heard = events[when.name]!, used = new Set([handler.id]);
      /** Whose rule it is: the entity that handles the event. */
      const owner = [...cards.values()].find((c) => c.rows.some((r) => r.id === handler.rule))!, isA = (id: string, of: string) => lineage((k) => kinds[k]?.kindOf, id).includes(of);
      let each: string | undefined;
      if (heard.comes === "encounter" && heard.on) {
        const whose = kinds[heard.on]?.name ?? "";
        if (onAMap(kinds, heard.on)) throw new Draft(handler, `An encounter has its own entity now, so “${when.words}” can't be ${whose}'s. Draw an entity for the encounter, give it an event for when an encounter begins, and let ${whose} handle that.`);
        const not = [...Object.entries(heard.roles).filter(([, r]) => !isA(heard.on!, r.kind)).map(([k]) => k), ...Object.keys(heard.fields)][0];
        if (not) throw new Draft(handler, `“${when.words}” can't carry ${not}: an encounter begins with nothing but itself. For whoever handles it, use self.`);
      }

      const loops = new Map<Card, { as: string; list: string } & Needs>();

      /** What comes in at a port, in the engine's own language. What it needs around it is added to `needs`. */
      const value = (to: Card, input: Port, needs: Needs, above: Card[] = []): string | undefined => {
        const wire = wires.find((w) => w.target === to.id && w.targetHandle === input.id);
        if (!wire) return undefined;
        const from = cards.get(wire.source), out = port(from, wire.sourceHandle, "Outputs");
        if (!from || !out) throw new Draft(to, `Connect ${input.name} again.`);
        if (!goes(out.type, input.type) && !/^Any(\[\])?$/.test(input.type) && out.type !== "Any") throw new Draft(to, `${input.name} takes ${input.type}, not ${out.type}.`);
        if (from === handler) {
          const k = keyOf(out.name), mine = handler.rows.filter((r) => r.group === "Outputs");
          // Who gave it, and what it was asked of.
          if (command && out === mine[0]) return "player_";
          if (command && out === mine[1]) return "self_";
          // Whoever handles it: the one the event is about, or, when it says of none of them, each that's there to hear it.
          // The third thing a handler gives is its own self; an event can carry one too.
          if (k === "self" && (out === mine[1] || (!(k in heard.roles) && !(k in heard.fields)))) {
            const mine = Object.entries(heard.roles).filter(([, r]) => isA(r.kind, owner.id)).map(([k]) => k);
            if (mine.length > 1) throw new Draft(to, `“${when.words}” carries ${mine.slice(0, -1).join(", ")} and ${mine.at(-1)}, and either could be the ${out.type} that handles it. Connect the one you mean to ${input.name}, not self.`);
            if (mine.length) return mine[0];
            const [wider] = Object.entries(heard.roles).find(([, r]) => isA(owner.id, r.kind)) ?? [];
            if (wider) throw new Draft(to, `“${when.words}” carries ${wider}, which may or may not be the ${out.type} that handles it. Put ${wider} through “Is a” and connect that to ${input.name}, not self.`);
            each = owner.id;
            return "self_";
          }
          if (!(k in heard.roles) && !(k in heard.fields)) throw new Draft(to, `Connect ${input.name} to something “${when.words}” carries.`);
          return k;
        }
        const { yes, no } = answersOf(from);
        // False is yes whenever true isn't, also when something it asks about isn't there.
        if (yes && out === no) {
          const own: Needs = { loops: [], guards: [] }, is = given(from, yes, own, above);
          for (const l of own.loops) if (!needs.loops.includes(l)) needs.loops.push(l);
          return `!(${[...own.guards, is].map((t) => `(${t})`).join(" && ")})`;
        }
        return given(from, out, needs, above);
      };
      /** What comes out of a step. */
      const given = (from: Card, out: Port, needs: Needs, above: Card[]): string => {
        if (above.includes(from)) throw new Draft(from, "This goes round in a circle.");
        used.add(from.id);
        const inputs = from.rows.filter((r) => r.group === "Inputs"), take = (r: Port, n = needs) => needed(from, r, n, [...above, from]);
        const uses = (n: Needs) => { for (const l of n.loops) if (!needs.loops.includes(l)) needs.loops.push(l); needs.guards.push(...n.guards); };
        const picks = from.filter ?? from.formula;
        const pick = (own: Needs) => {
          const found = `${picks}(${inputs.map((r) => take(r, own)).join(", ")})`;
          if (!out.type.endsWith("[]")) own.guards.push(`${found} != none`); // no match: what needs one doesn't happen
          return found;
        };
        if (picks && !answersOf(from).no) return pick(needs);
        if (from.filterBy === "item") {
          const item = take(inputs[0]!);
          needs.guards.push(take(inputs[1]!));
          return item;
        }
        if (from.each && out.name === "current") {
          if (!loops.has(from)) {
            const around: Needs = { loops: [], guards: [] }, list = take(inputs[0]!, around);
            loops.set(from, { as: `item${loops.size + 1}_`, list, ...around });
          }
          const loop = loops.get(from)!;
          for (const l of [...loop.loops, from]) if (!needs.loops.includes(l)) needs.loops.push(l);
          return loop.as;
        }
        /** What comes in, or nothing when something it needs isn't there. */
        const soft = (r: Port, own: Needs) => { const n: Needs = { loops: own.loops, guards: [] }, v = take(r, n); return { may: n.guards.length > 0, v: n.guards.length ? `(${n.guards.map((g) => `(${g})`).join(" && ")} ? ${v} : none)` : v }; };
        /** A yes or no decided once, so what follows from it can't change it for the rest. */
        const once = (own: Needs, test: string) => `chosen_('${from.id}', [${own.loops.map((l) => loops.get(l)!.as).join(", ")}], ${test}, [true]) == 0`;
        /** With both sides of it connected, it's decided once, so that only one of them happens. */
        const both = (test: (own: Needs) => string) => {
          const { no } = answersOf(from);
          if (!no || !wires.some((w) => w.source === from.id && w.sourceHandle === no.id)) return test(needs);
          const own: Needs = { loops: [], guards: [] }, is = test(own), tests = [...own.guards, is].map((t) => `(${t})`).join(" && ");
          uses({ loops: own.loops, guards: [] });
          return once(own, tests);
        };
        if (picks) return both(pick);
        if (from.condition) return both((own) => `${from.condition}(${inputs.map((r) => take(r, own)).join(", ")})`);
        const wiredTo = (r: Port) => wires.some((w) => w.target === from.id && w.targetHandle === r.id);
        const alike = (types: string[]) => types.find((t) => types.every((o) => goes(o, t) || o === "Any"));
        if (TESTS.includes(from.operation ?? "")) {
          const own: Needs = { loops: [], guards: [] }, tests = inputs.filter(wiredTo).map((r) => `(${soft(r, own).v})`);
          if (!tests.length) throw new Draft(from, `${title(from)} has nothing connected.`);
          uses(own);
          return once(own, from.operation === "All of" ? tests.join(" && ") : from.operation === "None of" ? `!(${tests.join(" || ")})` : tests.join(" || "));
        }
        if (ENDS.includes(from.operation ?? "")) {
          // Ends the For each that's connected to it: one around that, or beside it, stays open for what comes next.
          const each = cards.get(wires.find((w) => w.target === from.id && w.targetHandle === inputs[0]!.id)?.source ?? "");
          if (!each?.each) throw new Draft(from, `${title(from)}: connect a For each's current to item.`);
          const own: Needs = { loops: [], guards: [] }, item = take(inputs[0]!, own), test = soft(inputs[1]!, own).v, { list, loops: around, guards } = loops.get(each)!;
          if (`${list}${test}`.includes("rolled(")) throw new Draft(from, `${title(from)} can't take dice yet.`);
          const inner = own.loops.find((l) => l !== each && loops.get(l)!.loops.includes(each));
          if (inner) throw new Draft(from, `${title(from)} uses a For each inside this one that hasn't ended.`);
          const left: Needs = { loops: own.loops.filter((l) => l !== each), guards: [] }, all = guards.length ? `(${guards.map((g) => `(${g})`).join(" && ")} ? filled(${list}) : [])` : `filled(${list})`;
          for (const l of around) if (!left.loops.includes(l)) left.loops.push(l);
          uses(left);
          const run = (method: string) => `${all}.${method}(${item} => ${test})`;
          if (from.operation !== "First match") return once(left, from.operation === "Every item" ? run("every") : from.operation === "No item" ? `!${run("some")}` : run("some"));
          const found = run("find");
          needs.guards.push(`${found} != none`); // no match: what needs one doesn't happen
          return found;
        }
        const comparison = comparisonCalled(from.operation);
        if (comparison) {
          // Decided once, like an If / else. An operand that isn't there makes it a no; what needs that operand itself doesn't happen.
          const own: Needs = { loops: [], guards: [] };
          const sides = inputs.map((r) => { const n: Needs = { loops: own.loops, guards: [] }, v = take(r, n), w = wires.find((w) => w.target === from.id && w.targetHandle === r.id)!; return { v, guards: n.guards, type: port(cards.get(w.source), w.sourceHandle, "Outputs")!.type }; });
          const [a, b] = sides as [typeof sides[0], typeof sides[0]], same = (x: string, y: string) => goes(x, y) || goes(y, x);
          if (comparison.inclusive) { const odd = sides.find((s) => s.type !== "Number"); if (odd) throw new Draft(from, `${title(from)} takes two numbers, not ${odd.type}.`); }
          else if (isIn(comparison)) { if (!b.type.endsWith("[]") || !same(a.type, b.type.slice(0, -2))) throw new Draft(from, `${title(from)} takes something and a list of the same thing, not ${a.type} and ${b.type}.`); }
          else if (!same(a.type, b.type)) throw new Draft(from, `${title(from)} takes two of the same type, not ${a.type} and ${b.type}.`);
          uses(own);
          const passed = from.rows.filter((r) => r.group === "Outputs").indexOf(out) - 1;
          if (passed >= 0) { needs.guards.push(...sides[passed]!.guards); return sides[passed]!.v; }
          const safe = (s: typeof a) => (s.guards.length ? `(${s.guards.map((g) => `(${g})`).join(" && ")} ? ${s.v} : none)` : s.v);
          return `chosen_('${from.id}', [${own.loops.map((l) => loops.get(l)!.as).join(", ")}], compared_('${from.inclusive ? comparison.inclusive ?? comparison.op : comparison.op}', ${safe(a)}, ${safe(b)}), [true]) == 0`;
        }
        switch (from.operation) {
          case "Read property": {
            if (!out.property) throw new Draft(from, `Choose what ${title(from)} reads.`);
            const from_ = take(inputs[0]!);
            if (out.property.field === PLACE) {
              // Where it is, as the platform says: what needs it doesn't happen when it isn't on the map.
              const via = out.property.via ? "." + keyFor(out.property.via, from) : "", place = `${from_}${via}.${POSITION}`;
              needs.guards.push(...(via ? [`${from_}${via} != none`] : []), `${place} != none`);
              return place;
            }
            const read = [from_, ...[out.property.via, out.property.field].flatMap((r) => (r ? [keyFor(r, from)] : []))].join(".");
            if (out.property.part) {
              // One of an area's own, or a line's: what needs it doesn't happen when there's none, or it hasn't one.
              if (![...AREA_PARTS, ...LINE_PARTS].some(([k]) => k === out.property!.part)) throw new Draft(from, `Choose what ${title(from)} reads again.`);
              needs.guards.push(`${read} != none`, `${read}.${out.property.part} != none`);
              return `${read}.${out.property.part}`;
            }
            // A condition is asked, so what's read is its answer now.
            return asksIt(out.property.field) ? `asks_(${read})` : read;
          }
          case "Select": {
            const list = cards.get(wires.find((w) => w.target === from.id)?.source ?? "");
            if (list?.operation !== "Enum") throw new Draft(from, `${title(from)} needs an enum.`);
            used.add(list.id);
            const picked = port(cards.get(list.enum ?? ""), from.pick ?? "", "Values")?.name;
            if (!picked) throw new Draft(from, `Choose which value ${title(from)} gives.`);
            return quoted(picked);
          }
          case "If / else": {
            // The first case that's the same as the value, decided once: what follows can't change which one it was.
            const own: Needs = { loops: [], guards: [] };
            const given = inputs.map((r) => {
              if (r.pick) {
                const is = [...cards.values()].find((c) => c.kind === "enum" && port(c, r.pick!, "Values"));
                if (!is) throw new Draft(from, `Connect ${title(from)}'s value again.`);
                return { type: is.name, v: quoted(port(is, r.pick, "Values")!.name) };
              }
              const n: Needs = { loops: own.loops, guards: [] }, v = take(r, n);
              return { type: wires.map((w) => (w.target === from.id && w.targetHandle === r.id ? port(cards.get(w.source), w.sourceHandle, "Outputs")!.type : "")).join(""), v: n.guards.length ? `(${n.guards.map((g) => `(${g})`).join(" && ")} ? ${v} : none)` : v };
            });
            const [tested, ...cases] = given, nth = from.rows.filter((r) => r.group === "Outputs").indexOf(out);
            const odd = cases.findIndex((c) => !goes(c.type, tested!.type) && !goes(tested!.type, c.type));
            if (odd >= 0) throw new Draft(from, `${inputs[odd + 1]!.name} takes ${tested!.type}, not ${cases[odd]!.type}.`);
            uses(own);
            return `chosen_('${from.id}', [${own.loops.map((l) => loops.get(l)!.as).join(", ")}], ${tested!.v}, [${cases.map((c) => c.v).join(", ")}]) == ${nth < cases.length ? nth : -1}`;
          }
          case "Is set": {
            // Decided once: what follows from there being nothing can't make it something for the rest.
            const own: Needs = { loops: [], guards: [] }, n: Needs = { loops: own.loops, guards: [] }, v = take(inputs[0]!, n);
            uses(own);
            const set = `chosen_('${from.id}', [${own.loops.map((l) => loops.get(l)!.as).join(", ")}], ${n.guards.length ? `(${n.guards.map((g) => `(${g})`).join(" && ")} ? ${v} : none)` : v} == none, [true]) == -1`;
            if (out.name === "is set") return set;
            needs.guards.push(set); // what needs the value happens only when there is one
            return v;
          }
          case OR_DEFAULT: {
            const types = inputs.flatMap((r) => typeAt(from, r) ?? []);
            if (types.length === 2 && !alike(types)) throw new Draft(from, `${title(from)} takes two of the same type, not ${types[0]} and ${types[1]}.`);
            const own: Needs = { loops: [], guards: [] }, given = soft(inputs[0]!, own), or = soft(inputs[1]!, own), v = `(${given.v} ?? ${or.v})`;
            uses(own);
            if (or.may) needs.guards.push(`${v} != none`);
            return v;
          }
          case "Pick by value": {
            // Which case it is, decided once. An answer with nothing connected is the same as otherwise.
            const { value: tested, otherwise, cases } = picksOf(inputs), by: Needs = { loops: [], guards: [] }, v = soft(tested, by).v, is = typeAt(from, tested)!;
            const each = cases.map(({ is: row, gives }) => {
              if (!row) {
                if (gives.pick === YES) { if (!["Boolean", "Any"].includes(is)) throw new Draft(from, `Connect ${title(from)}'s value again.`); return "true"; }
                const list = [...cards.values()].find((c) => c.kind === "enum" && port(c, gives.pick ?? "", "Values"));
                if (!list || (is !== list.name && is !== "Any")) throw new Draft(from, `Connect ${title(from)}'s value again.`);
                return quoted(port(list, gives.pick!, "Values")!.name);
              }
              const t = typeAt(from, row), c = soft(row, by).v;
              if (!alike([t!, is])) throw new Draft(from, `${title(from)}'s ${row.name} takes ${is}, not ${t}.`);
              return c;
            });
            const answers = [otherwise, ...cases.map((c) => c.gives).filter(wiredTo)], types = answers.flatMap((r) => typeAt(from, r) ?? []);
            if (types.length && !alike(types)) throw new Draft(from, `${title(from)} gives one type, not ${[...new Set(types)].join(" and ")}.`);
            const nth = `chosen_('${from.id}', [${by.loops.map((l) => loops.get(l)!.as).join(", ")}], ${v}, [${each.join(", ")}])`, own: Needs = { loops: by.loops, guards: [] };
            const given = new Map(answers.map((r) => [r, soft(r, own)]));
            uses(own);
            const picked = `(${cases.map((c, i) => (given.has(c.gives) ? `${nth} == ${i} ? ${given.get(c.gives)!.v} : ` : "")).join("")}${given.get(otherwise)!.v})`;
            if ([...given.values()].some((g) => g.may)) needs.guards.push(`${picked} != none`);
            return picked;
          }
          case "How many": return `filled(${take(inputs[0]!)}).length`;
          case "Look up": {
            const [held, by] = inputs.map((r) => typeAt(from, r)), map = mapInWords(held ?? "", [...cards.values()].filter((c) => c.kind === "enum").map((c) => c.name));
            if (held && held !== "Any" && !map) throw new Draft(from, `${title(from)} takes a map, not ${held}.`);
            if (map && by && ![map.key, "Text", "Any"].includes(by)) throw new Draft(from, `${title(from)} looks for ${map.key}, not ${by}.`);
            const found = `${take(inputs[0]!)}[${take(inputs[1]!)}]`;
            needs.guards.push(`${found} != none`); // no map, no key or no entry: what needs the value doesn't happen
            return found;
          }
          case "Constant": {
            if (typeof from.said === "string" && !from.said) throw new Draft(from, "Give this text a value.");
            if (from.said !== undefined) return typeof from.said === "string" ? quoted(from.said) : String(from.said);
            if (from.dice !== undefined) { if (!isDice(from.dice)) throw new Draft(from, "Write this as dice and numbers, such as 1d6 + 2."); return `'${from.dice}'`; }
            if (from.number === undefined) throw new Draft(from, "Give this number a value.");
            return from.number < 0 ? `(${from.number})` : String(from.number);
          }
          case "Collect": {
            // Everything its For each comes to, as one list; a list from each is joined into it.
            const own: Needs = { loops: [], guards: [] }, each = take(inputs[0]!, own);
            if (each.includes("rolled(")) throw new Draft(from, `${title(from)} can't take dice yet.`);
            if (!own.loops.length) throw new Draft(from, `Connect ${title(from)} to something from a For each.`);
            const only = (tests: string[], then: string) => (tests.length ? `(${tests.map((t) => `(${t})`).join(" && ")} ? ${then} : [])` : then);
            return own.loops.reduceRight((inner, l, i) => {
              const { as, list, guards } = loops.get(l)!;
              return only(guards, `filled(${list}).flatMap(${as} => ${i === own.loops.length - 1 ? only(own.guards, inner) : inner})`);
            }, inputs[0]!.type.endsWith("[]") ? `filled(${each})` : `filled([${each}])`);
          }
          case "Calculate": {
            if (out.type === DICE) {
              if (from.math === "*" || from.math === "/") throw new Draft(from, "A dice formula can be added to or taken from, not multiplied or divided.");
              const [a, b] = [take(inputs[0]!), take(inputs[1]!)];
              return from.math === "-" ? `takeDice(${a}, ${b})` : `addDice([${a}, ${b}])`;
            }
            const sum = `(${take(inputs[0]!)} ${from.math ?? "+"} ${take(inputs[1]!)})`;
            if (from.math === "/") needs.guards.push(`${sum} != none`); // divided by nothing: what needs the answer doesn't happen
            return sum;
          }
          case "Round": return `rounded_('${from.round ?? "down"}', ${take(inputs[0]!)})`;
          case "Total": {
            if (!["Number", DICE].includes(out.type)) throw new Draft(from, `${title(from)} adds up a list of numbers or of Dice formulae.`);
            return `${out.type === DICE ? "addDice" : "sum"}(filled(${take(inputs[0]!)}))`;
          }
          case "Join lists": return `[...filled(${take(inputs[0]!)}), ...filled(${take(inputs[1]!)})]`;
          case "Make dice": return `diceFrom(${take(inputs[0]!)}, ${take(inputs[1]!)})`;
          case "Position of": {
            const place = `positionOf(${take(inputs[0]!)})`;
            needs.guards.push(`${place} != none`); // not on the map: what needs where it is doesn't happen
            return place;
          }
          case "Feet between": case "Point toward": case "Point away":
            return `${{ "Feet between": "feetBetween", "Point toward": "pointToward", "Point away": "pointAway" }[from.operation]}(${inputs.map((r) => take(r)).join(", ")})`;
          case "Create": {
            // A new one, made once: for the event, or for each item it's made with. It's there for as long as something holds it.
            const entity = from.isa && cards.get(from.isa);
            if (!entity) throw new Draft(from, "Choose which entity it creates.");
            const own: Needs = { loops: [], guards: [] }, given = inputs.filter(wiredTo).map((r) => `${quoted(keyFor(r.ref ?? "", from))}, ${soft(r, own).v}`);
            uses(own);
            return `created_('${from.id}', '${own.loops.map((l) => loops.get(l)!.as).join(" ")}', '${from.isa}', [${given.join(", ")}])`;
          }
          case "Is a": {
            if (!from.isa || (from.isa !== "position" && !cards.has(from.isa))) throw new Draft(from, "Choose which entity it asks for.");
            if (out.name === "is") return both((own) => `isA(${take(inputs[0]!, own)}, '${from.isa}')`);
            const thing = take(inputs[0]!), is = `isA(${thing}, '${from.isa}')`;
            needs.guards.push(is); // what needs it as that entity happens only when it is one
            return thing;
          }
          case "Roll dice": {
            // Drawn before there were formulas: a count and sides.
            const own: Needs = { loops: [], guards: [] }, given = inputs.map((r) => take(r, own)), dice = given.length === 2 ? `diceFrom(${given.join(", ")})` : given[0];
            uses(own);
            return `rolled('${from.id}', '${own.loops.map((l) => loops.get(l)!.as).join(" ")}', ${dice})`;
          }
          case "Request Roll": {
            const test = inputs.find((r) => r.name === "if"), only = test && value(from, test, needs);
            if (only) needs.guards.push(only); // what needs its total happens only when it's asked for
            return requested(from, needs);
          }
        }
        throw new Draft(from, `${from.operation ?? title(from)} can't run in a rule yet.`);
      };
      const needed = (to: Card, input: Port, needs: Needs, above?: Card[]) => {
        const v = value(to, input, needs, above);
        if (v === undefined) throw new Draft(to, `${title(to)} needs ${input.name}.`);
        return v;
      };

      /** What a Request Roll comes to, asked for once: for the event, or for each item it's about. No one connected is the GM. */
      const requested = (step: Card, needs: Needs): string => {
        const own: Needs = { loops: [], guards: [] }, by = (name: string) => step.rows.find((r) => r.group === "Inputs" && r.name === name)!;
        const dice = needed(step, by("roll"), own), who = value(step, by("who"), own) ?? "null";
        for (const l of own.loops) if (!needs.loops.includes(l)) needs.loops.push(l);
        needs.guards.push(...own.guards);
        return `requested('${step.id}', '${own.loops.map((l) => loops.get(l)!.as).join(" ")}', ${dice}, ${who})`;
      };
      const asks = [...cards.values()].some((c) => c.operation === "Request Roll");

      /** A yes or no that says when a step runs. */
      const tells = (w: Wire) => port(cards.get(w.source), w.sourceHandle, "Outputs")?.type === "Boolean" && port(cards.get(w.target), w.targetHandle, "Inputs")?.type === "Signal";
      /** Whether what a step is given comes from this rule's event. */
      const ours = (id: string) => { const seen = new Set([id]); for (const at of seen) for (const w of wires) if (w.target === at) seen.add(w.source); return seen.has(handler.id); };
      type Placed = { loops: Card[]; run: (open: Card[]) => Step[] };
      const all = (tests: string[], then: Step[]): Step[] => {
        const test = [...new Set(tests)];
        if (!test.length) return then;
        const only = test.length > 1 ? test.map((t) => `(${t})`).join(" && ") : test[0]!;
        return then.length === 1 && !then[0]!.if ? [{ if: only, ...then[0] }] : [{ if: only, do: then }];
      };
      /** What a signal leads to, in the order it was connected. */
      const after = (from: Card, signal: string, open: Card[], path: Card[]): Step[] => {
        const out = from.rows.find((r) => r.group === "Outputs" && r.name === signal && r.type === "Signal");
        const next = wires.filter((w) => (out && w.source === from.id && w.sourceHandle === out.id) || (from === handler && tells(w) && ours(w.target))).map((w) => cards.get(w.target)!);
        const round = next.find((c) => path.includes(c));
        if (round) throw new Draft(round, "This goes round in a circle.");
        return place(next.map((c) => prepare(c, [...path, c])), open, path);
      };
      /** Steps that use the same For each's item run together, once for each. */
      const place = (steps: Placed[], open: Card[], path: Card[]): Step[] => {
        const out: Step[] = [], left = [...steps];
        const missing = (s: Placed) => s.loops.find((l) => !open.includes(l));
        while (left.length) {
          const first = left.shift()!, loop = missing(first);
          // While a roll is waited for, only what follows from it waits: each of the others is a branch of its own.
          if (!loop) { 
            let does = first.run(open);
            const only = steps.length > 1 && does.length === 1 ? does[0]!.if : undefined;
            if (only) { const { if: _, ...rest } = does[0]!; does = [asks ? { if: only, early: true, do: [rest] } : { ...does[0]!, early: true }]; } else if (asks && steps.length > 1) does = [{ do: does }];
            out.push(...does); continue;
          }
          const group = [first, ...left.filter((s) => missing(s) === loop)], { as, list, guards } = loops.get(loop)!;
          left.splice(0, left.length, ...left.filter((s) => !group.includes(s)));
          out.push(...all(guards, [{ forEach: `filled(${list})`, as, do: place(group, [...open, loop], path) }]), ...after(loop, "done", open, path));
        }
        return out;
      };
      const prepare = (step: Card, path: Card[]): Placed => {
        const needs: Needs = { loops: [], guards: [] }, inputs = step.rows.filter((r) => r.group === "Inputs");
        used.add(step.id);
        if (step.operation === "End") return { loops: [], run: () => [] };
        const test = inputs.find((r) => r.name === "if" && r.type === "Boolean"), when = inputs.find((r) => r.type === "Signal");
        if (when && wires.some((w) => w.target === step.id && w.targetHandle === when.id && tells(w))) needs.guards.push(needed(step, { ...when, type: "Boolean" }, needs));
        if (step.operation === "Only if") {
          const only = needed(step, test!, needs);
          if (!wires.some((w) => w.source === step.id)) throw new Draft(step, "Connect yes to what happens then.");
          return { loops: needs.loops, run: (open) => all([...needs.guards, only], after(step, "yes", open, path)) };
        }
        let does: Step, then: string;
        if (step.operation === "Publish event") {
          if (!step.publish) throw new Draft(step, "Choose the event it publishes.");
          const what = eventOf(step.publish.entity, step.publish.event);
          if (!what.name) throw new Draft(step, `“${what.words ?? "Its event"}” isn't something that happens in this system yet.`);
          const { roles, fields } = events[what.name]!, given: Record<string, string> = {};
          for (const [k, optional] of [...Object.entries(roles).map(([r, x]) => [r, x.count === "optional"] as const), ...Object.entries(fields).map(([f, t]) => [f, String(t).endsWith("?")] as const)]) {
            const input = inputs.find((r) => keyOf(r.name) === k && r !== test);
            const v = input && value(step, input, needs);
            if (v !== undefined) given[k] = v;
            else if (!optional) throw new Draft(step, `${title(step)} needs ${k}.`);
          }
          does = { emit: what.name, with: given }; then = "published";
        } else if (step.operation === "Give command") {
          const row = step.command && port(cards.get(step.command.entity), step.command.command, "Commands"), what = row && commands[row.id];
          if (!what) throw new Draft(step, row ? `“${row.name}” carries something this system doesn't have yet.` : "Choose the command it gives.");
          const [to, ...carried] = inputs.filter((r) => r !== test && r.type !== "Signal"), given: Record<string, string> = {};
          for (const k of [...Object.keys(what.roles), ...Object.keys(what.fields)]) {
            const input = carried.find((r) => keyOf(r.name) === k);
            if (!input) throw new Draft(step, `Choose what ${title(step)} gives again.`);
            given[k] = needed(step, input, needs);
          }
          does = { give: row!.id, of: needed(step, to!, needs), with: given }; then = "done";
        } else if (step.operation === "Refuse") {
          if (!step.said) throw new Draft(step, "Say why it's refused.");
          does = { reject: "refused", because: quoted(String(step.said)) }; then = "";
        } else if (step.operation === "Change value") {
          const m = step.mutation, by = inputs.find((r) => r.name === "value");
          if (!m) throw new Draft(step, "Choose the field it changes.");
          const field = port(cards.get(m.owner), m.field, "Fields");
          if (field?.app) throw new Draft(step, `The app fills in ${cards.get(m.owner)!.name}'s ${field.name}, so a rule can't change it.`);
          if ("held" in m) {
            const key = inputs.find((r) => r.name === "for"), of = needed(step, inputs[0]!, needs), what = m.way === "nothing" ? "none" : needed(step, by!, needs), change = keyFor(m.field, step);
            does = { change, of, ...(m.way === "gain" ? { add: what } : m.way === "lose" ? { drop: what } : { put: what }), ...(key ? { at: needed(step, key, needs) } : {}) };
          } else {
          const of = needed(step, inputs[0]!, needs), to = (by && value(step, by, needs)) ?? String(m.value);
          does = { change: keyFor(m.field, step), of, ...(m.way === "becomes" ? { to } : { by: m.way === "lose" ? `-(${to})` : to }) }; }
          then = "changed";
        } else if (step.operation === "Ask to move") {
          const [thing, to, most] = inputs.filter((r) => r !== test && r.type !== "Signal"), by = most && value(step, most, needs);
          does = { move: needed(step, thing!, needs), to: needed(step, to!, needs), ...(by === undefined ? {} : { by }) }; then = "moved";
        } else if (step.operation === "Interrupt Action") {
          does = { interrupt: needed(step, inputs.find((r) => r !== test && r.type !== "Signal")!, needs) }; then = "interrupted";
        } else if (step.operation === "Set Order") {
          const [who, order] = inputs.filter((r) => r !== test && r.type !== "Signal");
          does = { order: needed(step, order!, needs), of: needed(step, who!, needs) }; then = "set";
        } else if (step.operation === "Request Roll") {
          does = { request: requested(step, needs) }; then = "rolled";
        } else throw new Draft(step, `${step.operation ?? title(step)} can't run in a rule yet.`);
        const only = test && value(step, test, needs);
        // Once every rule that handles it is finished, with everything that led to and every roll it needed.
        const whole = (open: Card[]): Step => { const handled = after(step, "when handled", open, path); return handled.length ? { ...does, handled } : does; };
        return { loops: needs.loops, run: (open) => all([...needs.guards, ...(only ? [only] : [])], [whole(open), ...after(step, step.rows.find((r) => r.group === "Outputs" && r.type === "Signal")?.name ?? then, open, path)]) };
      };

      const gate = command && handler.rows.find((r) => r.group === "Inputs" && r.name === AVAILABLE), asked: Needs = { loops: [], guards: [] };
      const open = gate && value(handler, gate, asked), available = open && [...new Set(asked.guards), open].map((t) => `(${t})`).join(" && ");
      if (available) {
        if (asked.loops.length) throw new Draft(handler, `${AVAILABLE} is one yes or no, not one for each.`);
        if (/\b(rolled|requested|created_)\(/.test(available)) throw new Draft(handler, `${AVAILABLE} can't roll dice or create anything.`);
        const carried = [...Object.keys(heard.roles), ...Object.keys(heard.fields)].find((k) => new RegExp(`(?<![.\\w'])${k}(?![\\w'])`).test(available));
        if (carried) throw new Draft(handler, `${AVAILABLE} is asked before anyone chooses ${carried}, so it can't use it. Check that in the implementation, and Refuse.`);
      }
      const then = after(handler, "triggered", [], [handler]);
      if (!then.length) throw new Draft(handler, "Connect triggered to what the rule does, such as Move Token or Publish Event.");

      // Anything else wired into this rule would be drawn but not run, so it isn't passed over in silence.
      const near = new Set([handler.id]);
      for (const id of near) for (const w of wires) {
        for (const other of w.source === id ? [w.target] : w.target === id ? [w.source] : []) if (cards.get(other)?.kind === "step") near.add(other);
      }
      const idle = [...near].find((id) => !used.has(id));
      if (idle) throw new Draft(cards.get(idle)!, `Nothing in the rule uses ${title(cards.get(idle)!)}.`);

      const inputs = Object.fromEntries(Object.entries(heard.roles).map(([r, x]) => [r, { kind: x.kind, ...(x.count === "optional" ? { optional: true } : {}) }]));
      return { card: handler.id, name, rule: { id: "drawn:" + handler.id, name, when: when.name, ...(command ? { command: true as const } : {}), ...(available ? { available } : {}), ...(each ? { each } : {}), inputs, then }, ...(each && when.name !== changedEvent(diagram as never) && !(b as { events?: Record<string, { comes?: string }> }).events?.[when.name]?.comes ? { note: `${when.words} doesn't carry ${/^[aeiou]/i.test(kinds[each]?.name ?? "") ? "an" : "a"} ${kinds[each]?.name ?? each}, so self is empty here when a command leads to it, and nothing runs.` } : {}) };
    } catch (e) {
      if (e instanceof Draft) return { card: handler.id, name, problem: { card: e.card.id, words: e.words } };
      throw e;
    }
  });
}

/** The drawn rules that run. */
export const runningRules = (b: object) => drawnRules(b).flatMap((d) => ("rule" in d ? [d.rule] : []));
