/** Saving a drawing: its enums, conditions, entities and events are the system's own, written together and checked whole. */
import type { Bundle } from "./interpreter.ts";
import { domainOf, idFrom, listUsers, listValues, withListValues } from "./designer.ts";
import { canChange, drawEnums, enumsOf, isMine, plain, type Drawing, type Listed } from "./enums.ts";
import { validateBundle } from "./validate.ts";
import { runningRules } from "./rule-graph.ts";
import { drawDomain, withDrawnDomain } from "./domain.ts";
import { drawConditions, withChangedConditions, withNewConditions } from "./domain-conditions.ts";
import { eachOf, parts } from "./conditions.ts";
import { phraseOf } from "./phrases.ts";

type Meta = { name: string; inputs: { type: string }[]; enums?: unknown[] };
/** Names the canvas already gives a field's type. */
const TYPE_NAMES = ["integer", "text", "boolean", "any", "signal"];

/** The conditions and filters that take this kind of thing and read this field of something. */
const readers = (b: Bundle, kind: string, field: string) => Object.values((b as unknown as { formulas?: Record<string, { expr: string; condition?: Meta; filter?: Meta }> }).formulas ?? {})
  .flatMap((f) => { const m = f.condition ?? f.filter; return (m?.inputs.some((i) => i.type === kind) || f.expr.includes(`'${kind}'`)) && new RegExp(`\\.${field}\\b`).test(f.expr) ? [m!.name] : []; });

/** The system with this drawing, and the lists its enum cards change. Refused whole if any part can't be done. */
export function withDiagram<D extends Drawing>(b: Bundle, diagram: D): { ok: true; bundle: Bundle } | { ok: false; problems: string[] } {
  const problems: string[] = [];
  const before = ((b as { diagram?: Drawing }).diagram?.cards ?? []).filter((c) => c.kind === "enum");
  // A new enum gets its list when it's first saved. The open canvas may not know it yet, but its card's id does.
  const nodes = ((b as { diagram?: Drawing }).diagram?.cards ?? []).filter((c) => c.kind === "condition");
  const linked = diagram.cards.map((c) => (c.kind === "enum" ? { ...c, list: c.list ?? before.find((p) => p.id === c.id)?.list } : c.kind === "condition" ? { ...c, condition: c.condition ?? nodes.find((p) => p.id === c.id)?.condition } : c));
  const drawn = linked.filter((c) => c.kind === "enum");
  let out = structuredClone(b);
  const lists = () => ((out as Listed).lists ??= {});

  // What a condition or filter takes can't go from under it.
  // A condition on the domain canvas takes what its node says now; the drawing is refused if that's gone.
  const onNode = new Set(linked.flatMap((c) => (c.kind === "condition" && c.condition ? [c.condition] : [])));
  const takers = (type: string) => Object.entries((b as unknown as { formulas?: Record<string, { expr: string; condition?: Meta; filter?: Meta }> }).formulas ?? {}).flatMap(([sig, f]) => { const m = f.condition ?? f.filter; return (!onNode.has(parts(sig).id) && m?.inputs.some((i) => (eachOf(i.type) ?? i.type) === type)) || (m && f.expr.includes(`A(`) && f.expr.includes(`'${type}'`)) || m?.enums?.includes(type) ? [m!.name] : []; });

  // An enum of the designer's own that's gone from the drawing is gone from the system, unless something uses it.
  for (const gone of before) {
    if (!gone.list || !isMine(out, gone.list) || drawn.some((c) => c.list === gone.list)) continue;
    const users = [...new Set(listValues(out, gone.list).flatMap((v) => listUsers(out, gone.list!, v)).concat(takers(gone.list)))];
    if (users.length) problems.push(`${gone.name} is used by ${users.join(" and ")}, so it can't be removed.`);
    else delete lists()[gone.list];
  }

  const kinds = domainOf(b).kinds.filter((k) => !k.drawn).map((k) => plain(k.name));
  const entities = diagram.cards.filter((c) => c.kind === "entity").map((c) => plain(c.name));
  const taken = new Set<string>();
  for (const c of drawn) {
    const name = c.name.trim();
    // Undo can bring back an enum whose list is already gone: it's made again.
    if (c.list && !enumsOf(out).some((e) => e.id === c.list)) delete c.list;
    if (c.list && taken.has(c.list)) { problems.push(`${name} is on the canvas twice.`); continue; }
    if (!c.list || isMine(out, c.list)) {
      const id = idFrom(name);
      if (!name) { problems.push("An enum needs a name."); continue; }
      if (!/^[a-z][a-zA-Z0-9]{0,29}$/.test(id)) { problems.push(`${name}: an enum's name is letters, numbers and spaces, up to 30.`); continue; }
      const clash = drawn.some((o) => o !== c && plain(o.name) === plain(name))
        || enumsOf(out).some((e) => e.id !== c.list && !drawn.some((o) => o.list === e.id) && plain(e.name) === plain(name));
      if (clash) { problems.push(`There's already an enum called ${name}.`); continue; }
      if (TYPE_NAMES.includes(plain(name)) || kinds.includes(plain(name)) || entities.includes(plain(name))) {
        problems.push(`${name} already names something else in this system. Give the enum another name.`); continue;
      }
      if (!c.list) {
        let free = id;
        for (let i = 2; lists()[free] || enumsOf(out).some((e) => e.id === free) || domainOf(b).kinds.some((k) => k.id === free); i++) free = id + i;
        c.list = free;
        lists()[free] = { name, mine: true, values: [] };
      } else lists()[c.list] = { ...lists()[c.list], name };
    }
    taken.add(c.list);
    if (!canChange(out, c.list)) continue;
    const next = c.rows.map((r) => plain(r.name));
    if (JSON.stringify(next) === JSON.stringify(listValues(out, c.list))) continue;
    const changed = withListValues(out, c.list, next);
    if (changed.ok) out = changed.bundle;
    else problems.push(...changed.problems);
  }
  const fresh = withNewConditions(out, linked);
  out = fresh.bundle;
  problems.push(...fresh.problems);
  const domain = withDrawnDomain(out, linked, { phrase: (n) => phraseOf(b, n), uses: (kind, field) => (field === undefined ? takers(kind) : readers(b, kind, field)) });
  out = domain.bundle;
  problems.push(...domain.problems);
  if (problems.length) return { ok: false, problems };
  (out as { diagram?: Drawing }).diagram = drawDomain(out, drawEnums(out, { ...diagram, cards: linked }));
  const changed = withChangedConditions(out, linked, fresh.made);
  if (changed.problems.length) return { ok: false, problems: changed.problems };
  out = changed.bundle;
  (out as { diagram?: Drawing }).diagram = drawConditions(out, (out as unknown as { diagram: Drawing }).diagram);
  // A drawn rule that runs takes the place of the written one with its name and event: there's one definition.
  const drawnNow = runningRules(out), same = (r: { name?: string; when: unknown }) => drawnNow.some((d) => plain(d.name) === plain(r.name ?? "") && [r.when].flat().join() === d.when);
  out.rules = out.rules.filter((r) => !same(r as { name?: string; when: unknown }));
  const checked = validateBundle(out as never);
  return checked.length ? { ok: false, problems: checked } : { ok: true, bundle: out };
}
