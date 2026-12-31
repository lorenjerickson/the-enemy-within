import { canBeOnMap } from "@wanderlust/engine/system/kinds";
import { AREA_PARTS } from "@wanderlust/engine/system/area";
import { LINE_PARTS } from "@wanderlust/engine/system/line";
import { isEntityField, lineage } from "@wanderlust/contracts/diagram";
import { fieldLabel } from "./field-labels";
import { typeWords } from "./field-types";
import { PLACE } from "@wanderlust/engine/system/kinds";
import { isMany } from "./relationships";
import type { Diagram } from "@wanderlust/contracts";
import type { Card, Row } from "./diagram-types";

type Path = NonNullable<Row["property"]>;
export type Choice = { path: Path; label: string; name: string; type: string };

export function samePath(a: Path | undefined, b: Path) {
  return a?.root === b.root && a.via === b.via && a.owner === b.owner && a.field === b.field && a.part === b.part;
}

// Handler self and publisher are identities, even if several entities share a type name.
export function propertySource(doc: Diagram, read: Card) {
  const input = read.rows.find((r) => r.group === "Inputs");
  const wire = doc.wires.find((w) => w.target === read.id && w.targetHandle === input?.id);
  const source = doc.cards.find((c) => c.id === wire?.source);
  const port = source?.rows.find((r) => r.id === wire?.sourceHandle && r.group === "Outputs");
  if (!source || !port) return {};
  const entities = doc.cards.filter((c) => c.kind === "entity");
  if (source.operation === "Implementation" && port === source.rows[3]) return { root: entities.find((c) => c.rows.some((r) => r.id === source.rule)), port, source };
  if (source.rule && source.operation !== "Implementation" && (port === source.rows[1] || port === source.rows[2])) {
    const receiver = entities.find((c) => c.rows.some((r) => r.id === source.rule));
    const handler = receiver?.rows.find((r) => r.id === source.rule);
    const root = port === source.rows[2] ? receiver : entities.find((c) => c.id === handler?.ref);
    return { root, port, source };
  }
  const matches = entities.filter((c) => c.name === port.type && port.type !== "Any" && !port.type.endsWith("[]"));
  return { root: matches.length === 1 ? matches[0] : undefined, port, source };
}

export function propertyChoices(doc: Diagram, read: Card): Choice[] {
  const { root } = propertySource(doc, read);
  if (!root) return [];
  const rootId = root.id;
  const choices: Choice[] = [];
  function fields(owner: Card, prefix: string, via?: string) {
    for (const r of owner.rows) {
      // A condition is asked: what's read is whether it's true now. A list of them isn't one yes or no.
      const asks = r.fieldType?.kind === "condition";
      if (!isEntityField(r) || (r.fieldType?.kind === "list" && r.fieldType.of.kind === "condition")) continue;
      choices.push({
        path: { root: rootId, ...(via ? { via } : {}), owner: owner.id, field: r.id },
        label: prefix + "." + fieldLabel(owner, r), name: r.name, type: asks ? "Boolean" : r.fieldType?.kind === "list" ? typeWords(doc, r.fieldType.of) + "[]" : r.type,
      });
      const parts = r.fieldType?.kind !== "primitive" ? [] : r.fieldType.name === "Area" ? AREA_PARTS : r.fieldType.name === "Line" ? LINE_PARTS : [];
      for (const [part, type] of parts)
        choices.push({ path: { root: rootId, ...(via ? { via } : {}), owner: owner.id, field: r.id, part }, label: `${prefix}.${fieldLabel(owner, r)} · ${part}`, name: `${r.name} ${part}`, type: ({ text: "Text", int: "Number", position: "Position", "position[]": "Position[]" })[type] });
    }
  }
  const line = lineage(doc.cards, root);
  for (const c of line) fields(c, root.name);
  for (const r of line.flatMap((c) => c.rows)) {
    if (r.group !== "Relationships" || !r.ref) continue;
    const owner = doc.cards.find((c) => c.kind === "entity" && c.id === r.ref);
    // What it's related to, itself, so that can be read further, gone through or changed.
    if (owner) choices.push({ path: { root: rootId, owner: line.find((c) => c.rows.includes(r))!.id, field: r.id }, label: root.name + "." + r.name, name: r.name, type: owner.name + (isMany(r) ? "[]" : "") });
    if (owner && !isMany(r)) for (const c of lineage(doc.cards, owner)) fields(c, root.name + "." + r.name + " → " + owner.name, r.id);
  }
  // Where something on a map is: the platform says, so no entity has a field for it.
  const here = (of: Card, prefix: string, via?: string) => {
    const all = lineage(doc.cards, of);
    if (all.some(canBeOnMap) && !all.some((c) => c.rows.some((r) => isEntityField(r) && r.name.trim().toLowerCase() === "position")))
      choices.push({ path: { root: rootId, ...(via ? { via } : {}), owner: of.id, field: PLACE }, label: prefix + ".position", name: "position", type: "Position" });
  };
  here(root, root.name);
  for (const r of line.flatMap((c) => c.rows)) {
    const of = r.group === "Relationships" && r.ref && !isMany(r) ? doc.cards.find((c) => c.kind === "entity" && c.id === r.ref) : undefined;
    if (of) here(of, root.name + "." + r.name + " → " + of.name, r.id);
  }
  return choices;
}

export function choiceFor(row: Row, choices: Choice[]) {
  if (row.property) return choices.find((o) => samePath(row.property, o.path));
  // Old drafts had only the output name/type. Never guess between matching paths.
  const matches = choices.filter((o) => o.name === row.name && o.type === row.type);
  return matches.length === 1 ? matches[0] : undefined;
}

// Upgrade before editing, while the original input wire and relationships still exist.
export function editableDiagram(doc: Diagram) {
  const copy = structuredClone(doc);
  // A change made before it could take its value, or whether it happens, from the canvas.
  for (const c of copy.cards) if (c.action === "write" && c.rows.length === 3)
    c.rows.splice(2, 0, { id: crypto.randomUUID(), group: "Inputs", name: "if", type: "Boolean" }, { id: crypto.randomUUID(), group: "Inputs", name: "value", type: c.mutation?.type ?? "Any" });
  // A move asked for before it was a command.
  for (const c of copy.cards) if (c.operation === "Ask to move") for (const r of c.rows) r.name = ({ thing: "mover", asked: "moved" } as Record<string, string>)[r.name] ?? r.name;
  for (const read of copy.cards.filter((c) => c.operation === "Read property")) {
    const choices = propertyChoices(copy, read);
    for (const r of read.rows) {
      if (r.group !== "Outputs" || r.property) continue;
      // An old "value:Any" placeholder is indistinguishable from a real output.
      // Keep unknown and ambiguous ports until the author removes them.
      const choice = choiceFor(r, choices);
      if (choice) r.property = choice.path;
    }
  }
  return copy;
}

// Only touch the ports owned by the picker. Removing a port can detach another read.
export function syncProperties(doc: Diagram, compatible: (a: string, b: string) => boolean) {
  const reads = doc.cards.filter((c) => c.operation === "Read property");
  const pending = new Set(reads);
  while (pending.size) {
    const read = pending.values().next().value!;
    pending.delete(read);
    const { root } = propertySource(doc, read);
    const choices = propertyChoices(doc, read);
    const input = read.rows.find((r) => r.group === "Inputs");
    if (input) input.type = root?.name || "Any";
    for (const r of read.rows.filter((r) => r.property)) {
      const choice = choices.find((o) => samePath(r.property, o.path));
      const changed = choice && r.type !== choice.type;
      if (choice) {
        r.name = choice.name;
        r.type = choice.type;
      } else read.rows = read.rows.filter((p) => p !== r);
      if (choice && !changed) continue;
      doc.wires = doc.wires.filter((w) => {
        if (w.source !== read.id || w.sourceHandle !== r.id) return true;
        const target = doc.cards.find((c) => c.id === w.target);
        if (target?.operation === "Read property") {
          pending.add(target);
          return !!choice;
        }
        const port = target?.rows.find((p) => p.id === w.targetHandle);
        return !!choice && !!port && compatible(r.type, port.type);
      });
    }
  }
}
