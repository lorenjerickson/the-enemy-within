/**
 * A rule drawn on the canvas, as the steps the engine already runs. The drawing is the only stored definition: this
 * reads it each time the system loads. A drawing that can't run yet stays a draft, and says which block is in the way.
 *
 * What runs so far: a handler of one of the system's events, its conditions, and what it publishes.
 */
import { lineage } from "./kinds.ts";
import { keyOf, phraseOf } from "./phrases.ts";

type Port = { id: string; name: string; type: string; group: string; ref?: string; event?: string };
type Card = { id: string; name: string; kind: string; kindOf?: string; operation?: string; rule?: string; condition?: string; publish?: { entity: string; event: string }; rows: Port[] };
type Wire = { source: string; sourceHandle: string; target: string; targetHandle: string };
type Event = { roles: Record<string, { kind: string; count: string }>; fields: Record<string, unknown> };
type Step = { if?: string; emit: string; with: Record<string, string> };
type Compiled = { id: string; name: string; when: string; inputs: Record<string, { kind: string; optional?: boolean }>; then: Step[] };
type Drawn = { events: Record<string, Event>; diagram?: { cards?: Card[]; wires?: Wire[] }; formulas?: Record<string, { condition?: { empty?: true } }> };

/** A drawn rule: what it runs as, or the block that keeps it a draft and why. */
export type DrawnRule = { card: string; name: string } & ({ rule: Compiled } | { problem: { card: string; words: string } });

class Draft { constructor(readonly card: Card, readonly words: string) {} }
const title = (c: Card) => c.name || c.operation || "This step";

export function drawnRules(b: object): DrawnRule[] {
  const { events, diagram } = b as Drawn;
  const cards = new Map((diagram?.cards ?? []).map((c) => [c.id, c])), wires = diagram?.wires ?? [];
  const port = (c: Card | undefined, id: string, group: string) => c?.rows.find((r) => r.id === id && r.group === group);
  /** The system's event that an entity's "Publishes" row stands for, by the words both use. */
  const eventOf = (entity: string | undefined, row: string | undefined) => {
    const words = port(cards.get(entity ?? ""), row ?? "", "Publishes")?.name;
    return { words, name: words === undefined ? undefined : events[row!] ? row : Object.keys(events).find((n) => phraseOf(b, n) === words) };
  };

  /** The same type, or a kind of it. */
  const goes = (out: string, taken: string) => {
    const of = [...cards.values()].find((c) => c.kind === "entity" && c.name === out);
    return out === taken || (!!of && lineage((id) => cards.get(id)?.kindOf, of.id).some((id) => cards.get(id)?.name === taken));
  };

  return [...cards.values()].filter((c) => c.rule).map((handler): DrawnRule => {
    const name = title(handler);
    try {
      const binding = [...cards.values()].flatMap((c) => c.rows).find((r) => r.id === handler.rule);
      const when = eventOf(binding?.ref, binding?.event);
      if (!when.name) throw new Draft(handler, `“${when.words ?? "Its event"}” isn't something that happens in this system yet.`);
      const heard = events[when.name]!, used = new Set([handler.id]);

      /** What comes in at a port, in the engine's own language. */
      const value = (to: Card, input: Port, above: Card[] = []): string | undefined => {
        const wire = wires.find((w) => w.target === to.id && w.targetHandle === input.id);
        if (!wire) return undefined;
        const from = cards.get(wire.source), out = port(from, wire.sourceHandle, "Outputs");
        if (!from || !out) throw new Draft(to, `Connect ${input.name} again.`);
        if (!goes(out.type, input.type) && input.type !== "Any" && out.type !== "Any") throw new Draft(to, `${input.name} takes ${input.type}, not ${out.type}.`);
        if (from === handler) {
          const k = keyOf(out.name);
          if (!(k in heard.roles) && !(k in heard.fields)) throw new Draft(to, `Connect ${input.name} to something “${when.words}” carries.`);
          return k;
        }
        if (!from.condition) throw new Draft(from, `${from.operation ?? title(from)} can't run in a rule yet.`);
        if (Object.entries((b as Drawn).formulas ?? {}).some(([sig, f]) => f.condition?.empty && sig.startsWith(from.condition + "("))) throw new Draft(from, `${title(from)} has nothing drawn inside yet.`);
        if (above.includes(from)) throw new Draft(from, "This goes round in a circle.");
        used.add(from.id);
        return `${from.condition}(${from.rows.filter((r) => r.group === "Inputs").map((r) => needed(from, r, [...above, from])).join(", ")})`;
      };
      const needed = (to: Card, input: Port, above?: Card[]) => {
        const v = value(to, input, above);
        if (v === undefined) throw new Draft(to, `${title(to)} needs ${input.name}.`);
        return v;
      };

      const triggered = handler.rows.find((r) => r.group === "Outputs" && r.name === "triggered" && r.type === "Signal");
      const next = wires.filter((w) => w.source === handler.id && w.sourceHandle === triggered?.id).map((w) => cards.get(w.target)!);
      if (!next.length) throw new Draft(handler, "Connect triggered to what the rule does, such as Publish event.");
      const then = next.map((step): Step => {
        if (step.operation !== "Publish event") throw new Draft(step, `${step.operation ?? title(step)} can't run in a rule yet.`);
        const what = eventOf(step.publish?.entity, step.publish?.event);
        if (!step.publish) throw new Draft(step, "Choose the event it publishes.");
        if (!what.name) throw new Draft(step, `“${what.words ?? "Its event"}” isn't something that happens in this system yet.`);
        used.add(step.id);
        const { roles, fields } = events[what.name]!, given: Record<string, string> = {};
        const inputs = step.rows.filter((r) => r.group === "Inputs"), test = inputs.find((r) => r.name === "if" && r.type === "Boolean");
        for (const [k, optional] of [...Object.entries(roles).map(([r, x]) => [r, x.count === "optional"] as const), ...Object.entries(fields).map(([f, t]) => [f, String(t).endsWith("?")] as const)]) {
          const input = inputs.find((r) => keyOf(r.name) === k && r !== test);
          const v = input && value(step, input);
          if (v !== undefined) given[k] = v;
          else if (!optional) throw new Draft(step, `${title(step)} needs ${k}.`);
        }
        const only = test && value(step, test);
        return { ...(only ? { if: only } : {}), emit: what.name, with: given };
      });

      // Anything else wired into this rule would be drawn but not run, so it isn't passed over in silence.
      const near = new Set([handler.id]);
      for (const id of near) for (const w of wires) {
        for (const other of w.source === id ? [w.target] : w.target === id ? [w.source] : []) if (cards.get(other)?.kind === "step") near.add(other);
      }
      const idle = [...near].find((id) => !used.has(id));
      if (idle) throw new Draft(cards.get(idle)!, `Nothing in the rule uses ${title(cards.get(idle)!)}.`);

      const inputs = Object.fromEntries(Object.entries(heard.roles).map(([r, x]) => [r, { kind: x.kind, ...(x.count === "optional" ? { optional: true } : {}) }]));
      return { card: handler.id, name, rule: { id: "drawn:" + handler.id, name, when: when.name, inputs, then } };
    } catch (e) {
      if (e instanceof Draft) return { card: handler.id, name, problem: { card: e.card.id, words: e.words } };
      throw e;
    }
  });
}

/** The drawn rules that run. */
export const runningRules = (b: object) => drawnRules(b).flatMap((d) => ("rule" in d ? [d.rule] : []));
