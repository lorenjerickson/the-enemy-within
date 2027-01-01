import { Duration, EffectFields } from "./f2a.ts";
import { z } from "zod";
const key = z.string().min(1).max(128);
const label = z.string().max(160);
const point = z.object({ x: z.number(), y: z.number() });
// What a field holds, by identity. The row's `type` keeps the words, so older drafts and wires read as before.
const plainType = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("primitive"), name: z.enum(["Number", "Text", "Boolean", "Dice formula", "Position", "Area", "Line", "Color", "Media"]) }),
  z.object({ kind: z.literal("enum"), id: key }),
  z.object({ kind: z.literal("entity"), id: key }),
]);
// A map holds a value for an enum's values; `match` is the value's own field that has to be the key it's under.
// One of several entities, or a "position"; what it holds says which.
const oneOfType = z.object({ kind: z.literal("oneOf"), of: z.array(key).max(50) });
// Each thing brings the condition itself, and what it needs to know: neither is known here.
const conditionType = z.object({ kind: z.literal("condition") });
const fieldType = z.union([plainType, z.object({ kind: z.literal("map"), key, value: plainType, match: key.optional() }),
  oneOfType, conditionType,
  // Any number of one of those.
  z.object({ kind: z.literal("list"), of: z.union([plainType, oneOfType, conditionType]) })]);
export type PlainType = z.infer<typeof plainType>;
export type FieldType = z.infer<typeof fieldType>;
/** The enums and entities a field's type is made of. */
export const typeUses = (t: FieldType | undefined): { kind: "enum" | "entity"; id: string }[] =>
  !t || t.kind === "primitive" || t.kind === "condition" ? [] : t.kind === "map" ? [{ kind: "enum", id: t.key }, ...typeUses(t.value)]
    : t.kind === "oneOf" ? t.of.filter((id) => id !== "position").map((id) => ({ kind: "entity", id })) : t.kind === "list" ? typeUses(t.of) : [t];
const row = z.object({
  id: key,
  name: label,
  type: z.string().max(4000),
  group: z.enum(["Fields", "Attributes", "Relationships", "Grants", "Publishes", "Handles", "Commands", "Inputs", "Outputs", "Values"]),
  ref: key.optional(),
  event: key.optional(),
  // On an If / else: the enum's value (its row) this case is, with nothing to connect.
  pick: key.optional(),
  // Where an event comes from, when a rule doesn't publish it: a player declares it, something on the map moved, or
  // this entity is an action, and it happens every second the action is active, for as long as its field `lasts` says.
  // Or it happens once, when the action has had all of those seconds.
  // Or this entity is an area on the map, and someone comes into it, leaves it, or is in it for another second.
  // Or it's something people have, and someone has it in use from now on, or not any more.
  comes: z.enum(["declared", "moved", "second", "completes", "enters", "leaves", "inside", "used", "unused", "encounter"]).optional(),
  lasts: key.optional(),
  fieldType: fieldType.optional(),
  // The app fills this field in while it's played.
  app: z.literal(true).optional(),
  // What this field holds is in use, so whoever has it has the actions it grants.
  inUse: z.literal(true).optional(),
  // On an action: this field is what granted it, so nobody is asked for it.
  grantor: z.literal(true).optional(),
  // A yes or no of something that's a line on a map: while it's yes, the line is open.
  opens: z.literal(true).optional(),
  // Of something with an area: it's stopped by a line on the map that says yes to anything this says yes to.
  stopsArea: z.literal(true).optional(),
  // What the engine reads a field of its own for, on a light or a level, and on an effect on a light. One that says something it no longer does says nothing.
  light: z.enum(["fades", "color", "on", "without"]).optional().catch(undefined),
  effect: z.enum(["rate", "amount", "takes", "colors", "steady"]).optional().catch(undefined),
  // What the engine reads a Level Transition's fields for.
  leads: z.enum(["from", "to", "both"]).optional().catch(undefined),
  // Of Terrain: what its area stops at its edge.
  ground: z.literal(true).optional().catch(undefined),
  // Of World and Campaign: the characters each has.
  cast: z.literal(true).optional().catch(undefined),
  // Of Campaign: where its party starts.
  party: z.enum(["level", "area"]).optional().catch(undefined),
  // Of Creature: its token. Of Token: where it is, and its picture. Of Character: who controls it.
  token: z.enum(["token", "position", "art", "control", "from"]).optional().catch(undefined),
  // Of Placement: what's there, and where. Of Item, Loot and Discovery: what's said about it, how much it is and of what. Of Disclosed Description: who each is for. Of World: the items there are.
  find: z.enum(["thing", "position", "description", "public", "private", "revealed", "value", "type", "from", "grants", "granted", "recipient", "target", "title", "veracity", "trigger", "discoveries", "when", "audience", "cues", "effect"]).optional().catch(undefined),
  // Of an Effect, and of a layer of one: what the engine reads each for.
  fx: z.enum(["name", "type", "blocks", "blockedBy", "media", "loops", "volume", "fallOff", "intensity", "layers", "shape", "colors", "amount", "life", "sizeAtStart", "sizeAtEnd", "opacityAtStart", "opacityAtEnd", "speed", "direction", "spread", "drag", "spin", "variation", "glows", "middle", "effects", "harmful"]).optional().catch(undefined),
  // The field it was drawn beside before the two were made one.
  was: key.optional(),
  property: z.object({ root: key, via: key.optional(), owner: key, field: key, part: key.optional() }).optional(),
});
const definition = z.object({
  id: key,
  name: z.string().trim().min(1).max(100),
  parameters: z.object({ creature: z.literal("Creature"), area: z.literal("Area") }),
  test: z.object({
    operation: z.literal("inArea"),
    point: z.literal("creature.tokenCenter"),
    area: z.literal("area"),
    negate: z.boolean(),
  }),
});
// Authoring drafts can leave the initial save, modifiers or duration undecided.
// The later save to end an effect is a different lifecycle event.
export const boostTarget = z.enum(["attack", "defense", "damage", "save", "check", "health"]);
export const diagramEffect = z.object({
  id: key,
  name: EffectFields.shape.name.max(100),
  applySaveAttr: EffectFields.shape.applySaveAttr,
  applySaveDc: EffectFields.shape.applySaveDc.nullable(),
  applySaveOutcome: z.literal("negates"),
  duration: Duration.refine((v) => v !== "instant").nullable(),
  modifiers: z.array(z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("boost"), target: boostTarget, value: z.string().regex(/^-?[1-9]\d{0,5}$/) }),
    z.object({ kind: z.literal("roll"), roll: z.enum(["attack", "attacked"]), mode: z.enum(["advantage", "disadvantage"]) }),
  ])).max(40),
});
const mutation = z.discriminatedUnion("type", [
  z.object({ owner: key, field: key, type: z.literal("Boolean"), way: z.literal("becomes"), value: z.boolean() }),
  z.object({ owner: key, field: key, type: z.literal("Number"), way: z.enum(["becomes", "gain", "lose"]), value: z.number().finite() }),
]);
// Any other field, which holds what's connected (a map, under a key that's connected too), or nothing any more; a list
// has it added, or taken out.
const held = z.object({ owner: key, field: key, type: label, held: z.literal(true), way: z.enum(["becomes", "nothing", "gain", "lose"]) });
const card = z.object({
  id: key,
  name: label,
  kind: z.enum(["entity", "step", "enum"]),
  // The entity this one is a kind of: it has everything that one has, and goes wherever that one is taken.
  kindOf: key.optional(),
  // Platform is in every system: where the app and the system meet. The others are which of the app's own things an entity
  // is, in systems from before Platform.
  app: z.enum(["platform", "user", "system", "world", "campaign", "run", "location", "level", "light", "lightEffect", "flicker", "colorChange", "toggle", "rangeChange", "falloffChange", "blockingType", "mapStructure", "door", "window", "wall", "levelTransition", "hazard", "trigger", "terrain", "creature", "character", "token", "controller", "placement", "item", "loot", "discovery", "effect", "audioEffect", "visualEffect", "effectLayer", "effectType", "layerShape", "disclosedDescription", "lootType", "grant", "knowledge", "objective", "modifier", "recipient", "veracityType", "modifierType", "itemUse", "audience", "cue", "instance", "player"]).optional(),
  // Whether something of this entity, or of a kind of it, can be on a map. In a drawing from before this, one that `stands`
  // for something there can, until it's said not to.
  onMap: z.boolean().optional(),
  // Choosing something of this entity, or of a kind of it that doesn't say otherwise, makes a copy of it.
  template: z.boolean().optional(),
  // From before World's lists: which of a run's tokens or areas are this entity. Nothing sets it any more; runs still read it.
  stands: z.enum(["characters", "creatures", "all", "hazards", "triggers"]).optional(),
  // What an entity's fields start as, by the field, its own or what it gets from what it's a kind of; a map's by the field
  // and one of its keys (`field/key`). An enum's value is its row; an entity it starts with is that entity. An action's
  // that isn't here is asked for when it's chosen.
  values: z.record(key, z.union([z.number().finite(), z.string().max(200), z.boolean()])).optional(),
  // The system list an enum card draws. A new enum has none until it is saved.
  list: key.optional(),
  rule: key.optional(),
  operation: label.optional(),
  // An older diagram's own inside/outside test. The system's conditions replaced them.
  conditionId: key.optional(),
  // One of the system's conditions, used here with this card's own connections.
  condition: key.optional(),
  // One of the system's filters: a list in, its matches out. (`filterBy` is the step inside a For each.)
  filter: key.optional(),
  // One of the system's formulas: its inputs in, its result out.
  formula: key.optional(),
  filterBy: z.enum(["condition", "item"]).optional(),
  each: z.literal(true).optional(),
  effectId: key.optional(),
  action: z.enum(["save", "apply", "write"]).optional(),
  mutation: z.union([mutation, held]).optional(),
  // A Constant's value, and what a Calculate does.
  number: z.number().finite().optional(),
  // What a Request Roll says it is, to whoever makes it.
  rollLabel: z.string().max(120).optional(),
  dice: z.string().max(200).optional(),
  // A Constant that's words, or a yes or no.
  said: z.union([z.string().max(100), z.boolean()]).optional(),
  // A Greater than or Less than that's also yes when both are the same.
  inclusive: z.boolean().optional(),
  // Which way a Round goes.
  round: z.enum(["down", "up", "nearest"]).optional(),
  // The enum whose values an Enum step gives, and the one of them (its row) a Select picks.
  enum: key.optional(),
  pick: key.optional(),
  // Which entity an Is a asks for, and which one a Create makes.
  isa: key.optional(),
  math: z.enum(["+", "-", "*", "/"]).optional(),
  // What a Publish event publishes: an event of one of the entities.
  publish: z.object({ entity: key, event: key }).optional(),
  // What a Give command gives: a command of one of the entities.
  command: z.object({ entity: key, command: key }).optional(),
  position: point,
  rows: z.array(row).max(500),
});
const wire = z.object({ id: key, source: key, target: key, sourceHandle: key, targetHandle: key });
const graph = z.object({
  version: z.literal(1),
  cards: z.array(card).max(500),
  wires: z.array(wire).max(2000),
  effects: z.array(diagramEffect).max(500).optional(),
  // What the system comes with, ready to use: effects its designer named with the layers they're made of, each by its
  // entity and the rows of its fields (or a row and one of a map's keys, `row/key`), and the sounds those play.
  library: z.object({
    things: z.array(z.object({ id: key, is: key, values: z.record(key, z.union([z.number().finite(), z.string().max(200), z.boolean(), z.array(z.string().max(200)).max(50)])) })).max(2000),
    media: z.array(z.object({ id: z.uuid(), name: z.string().trim().min(1).max(200), contentType: z.string().max(100) })).max(500),
  }).optional(),
  conditions: z.array(definition).max(500).optional(),
});

export type Diagram = z.infer<typeof graph>;

type Cards = Diagram["cards"];
/** An entity and what it's a kind of, nearest first. */
export function lineage(cards: Cards, card: Cards[number]) {
  const out = [card];
  for (let up = cards.find((c) => c.id === card.kindOf); up && !out.includes(up); up = cards.find((c) => c.id === up!.kindOf)) out.push(up);
  return out;
}
const oneOfNames = (type: string) => (/^One of\b/.test(type) && !type.endsWith("[]") ? type.slice(6).split(",").map((w) => w.trim()).filter(Boolean) : undefined);
/** Whether one type goes where another is taken: the same, a kind of it, or one of the several it can be. Types are in the canvas's words. */
export function goesAs(cards: Cards, out: string, taken: string): boolean {
  // A yes or no can say when a step runs: on yes.
  if (out === taken || (out === "Boolean" && taken === "Signal")) return true;
  const any = oneOfNames(taken);
  if (any) return (oneOfNames(out) ?? [out]).every((o) => any.some((t) => goesAs(cards, o, t)));
  if (out.endsWith("[]") !== taken.endsWith("[]")) return false;
  const name = (t: string) => t.replace(/\[\]$/, ""), card = cards.find((c) => c.kind === "entity" && c.name === name(out));
  return !!card && lineage(cards, card).some((c) => c.name === name(taken));
}
/** What one of the things a port gives is, when it gives a list or a map of them. */
export function itemType(cards: { id: string; name: string; rows: { id: string; fieldType?: FieldType }[] }[], out: { type: string; property?: { field: string } }): string | undefined {
  if (out.type.endsWith("[]")) return out.type.slice(0, -2);
  const t = out.property && cards.flatMap((c) => c.rows).find((r) => r.id === out.property!.field)?.fieldType;
  return t?.kind !== "map" ? undefined : t.value.kind === "primitive" ? t.value.name : cards.find((c) => c.id === (t.value as { id: string }).id)?.name;
}
/** Whether an event that comes then is an action's. */
export const ofAction = (comes?: string) => comes === "second" || comes === "completes";
/** What makes an entity an action: the event it has every second it's active or the one when it completes, its own or from what it's a kind of. */
export const actionEventOf = (cards: Diagram["cards"], card: Diagram["cards"][number]) => lineage(cards, card).flatMap((c) => c.rows).find((r) => r.group === "Publishes" && ofAction(r.comes));
/** An entity that grants something that isn't an entity, or grants it twice. */
export function grantProblem(doc: Diagram): string | undefined {
  for (const c of doc.cards) for (const r of c.rows) if (r.group === "Grants") {
    const to = doc.cards.find((x) => x.id === r.ref);
    if (c.kind !== "entity" || to?.kind !== "entity") return `${c.name} grants ${to?.name ?? r.name}, which isn't an entity.`;
    if (c.rows.some((x) => x !== r && x.group === "Grants" && x.ref === r.ref)) return `${c.name} grants ${to.name} twice.`;
  }
}
export function isEntityField(row: Diagram["cards"][number]["rows"][number]) {
  return row.group === "Fields" || row.group === "Attributes";
}

// Keep version 1 readable. Only the group changes, never a row's identity or order.
export function unifyFields(doc: Diagram): Diagram {
  return {
    ...doc,
    cards: doc.cards.map((card) => card.kind !== "entity" ? card : {
      ...card,
      rows: card.rows.map((r) => r.group === "Attributes" ? { ...r, group: "Fields" as const } : r),
    }),
  };
}

// A draft may be incomplete. Once both inputs are wired, the condition
// and the gate must refer to the same value, including the same loop instance.
export function gateProblem(doc: Diagram): string | undefined {
  const inputs = new Map(doc.wires.map((w) => [JSON.stringify([w.target, w.targetHandle]), w]));
  const cards = new Map(doc.cards.map((c) => [c.id, c]));
  const incoming = (id: string, port: string) => inputs.get(JSON.stringify([id, port]));
  for (const gate of doc.cards) {
    if (gate.filterBy !== "item") continue;
    const item = incoming(gate.id, gate.rows[0].id);
    const test = incoming(gate.id, gate.rows[1].id);
    const condition = test && cards.get(test.source);
    if (!(condition?.conditionId || condition?.condition) || !item) continue;
    const creatures = condition.rows.filter((r) => r.group === "Inputs" && r.type === gate.rows[0].type).map((r) => incoming(condition.id, r.id));
    if (creatures.length && creatures.every((w) => w && (item.source !== w.source || item.sourceHandle !== w.sourceHandle)))
      return `Connect the same ${gate.rows[0].type} output to the Condition and Filter.item.`;
  }
}

/** What a Change Value on a field that isn't a plain number or yes or no takes, as "name:Type": the value, and a map's key. */
export function writeInputs(doc: Pick<Diagram, "cards">, m: NonNullable<Diagram["cards"][number]["mutation"]>): string[] {
  if (!("held" in m)) return ["value:" + m.type];
  const t = doc.cards.find((c) => c.id === m.owner)?.rows.find((r) => r.id === m.field)?.fieldType, key = t?.kind === "map" ? doc.cards.find((c) => c.id === t.key)?.name : undefined;
  const of = key !== undefined ? m.type.slice(`Map of ${key} to `.length) : m.type.replace(/^List of /, "");
  return [...(m.way === "nothing" ? [] : ["value:" + of]), ...(key !== undefined ? ["for:" + key] : [])];
}
/** How a field like that can change; none, when nothing can change it. */
export const heldWays = (r: Diagram["cards"][number]["rows"][number]): ("becomes" | "nothing" | "gain" | "lose")[] => (["Number", "Boolean"].includes(r.type) || r.fieldType?.kind === "condition" || !r.fieldType ? [] : r.fieldType.kind === "list" ? ["gain", "lose"] : ["becomes", "nothing"]);

const actions = {
  save: ["Request save", "Inputs:creature:Creature", "Inputs:effect:Effect", "Outputs:pass:Signal", "Outputs:fail:Signal"],
  apply: ["Apply effect", "Inputs:when:Signal", "Inputs:target:Creature", "Inputs:effect:Effect", "Outputs:applied:Signal"],
  write: ["Change value", "Inputs:target:Any", "Inputs:when:Signal", "Outputs:changed:Signal"],
  source: ["Effect", "Outputs:effect:Effect"],
};

// Resolve built-in Handler ports by identity, even for duplicate entity names.
export function writeTarget(doc: Diagram, step: Diagram["cards"][number]) {
  const wire = doc.wires.find((w) => w.target === step.id && w.targetHandle === step.rows[0]?.id);
  const source = doc.cards.find((c) => c.id === wire?.source);
  const port = source?.rows.find((r) => r.id === wire?.sourceHandle && r.group === "Outputs");
  if (!source || !port) return;
  const entities = doc.cards.filter((c) => c.kind === "entity");
  if (source.operation === "Implementation" && source.rows[3] === port) return entities.find((c) => c.rows.some((r) => r.id === source.rule));
  if (source.rule && source.operation !== "Implementation" && (source.rows[1] === port || source.rows[2] === port)) {
    const receiver = entities.find((c) => c.rows.some((r) => r.id === source.rule));
    const handler = receiver?.rows.find((r) => r.id === source.rule);
    return source.rows[2] === port ? receiver : entities.find((c) => c.id === handler?.ref);
  }
  const matches = entities.filter((c) => c.name === port.type && port.type !== "Any" && !port.type.endsWith("[]"));
  return matches.length === 1 ? matches[0] : undefined;
}

export function actionProblem(doc: Diagram): string | undefined {
  const effects = new Set(doc.effects?.map((d) => d.id));
  if (effects.size !== (doc.effects?.length ?? 0)) return "Duplicate effect definition.";
  const cards = new Map(doc.cards.map((c) => [c.id, c]));
  const input = (id: string, handle: string) => doc.wires.find((w) => w.target === id && w.targetHandle === handle);
  const same = (a?: Diagram["wires"][number], b?: Diagram["wires"][number]) =>
    !a || !b || (a.source === b.source && a.sourceHandle === b.sourceHandle);
  for (const c of doc.cards) {
    if (c.mutation && c.action !== "write") return "Only Change value can write a field.";
    const kind = c.effectId ? "source" : c.action;
    if (!kind) continue;
    if (c.conditionId || isPiece(c) || c.filterBy || c.each || (c.effectId && (c.action || !effects.has(c.effectId))))
      return "Invalid effect or action reference.";
    // A change can take its value, and whether it happens, from the canvas; older ones hold only their own.
    const takes = c.action === "write" && c.mutation && "held" in c.mutation ? ["Inputs:if:Boolean", ...writeInputs(doc, c.mutation).map((x) => "Inputs:" + x)] : c.action === "write" && c.rows.length === 5 ? ["Inputs:if:Boolean", ...["Any", "Number", "Boolean"].filter((t) => t === c.rows[3].type).map((t) => "Inputs:value:" + t)] : [];
    const [title, ...own] = actions[kind], ports = [...own.slice(0, -1), ...takes, ...own.slice(-1)];
    if (c.operation !== title || c.kind !== "step" || ports.length !== c.rows.length ||
        new Set(c.rows.map((r) => r.id)).size !== ports.length ||
        c.rows.some((r, i) => [r.group, r.name, r.type].join(":") !== ports[i])) return "Invalid " + title + " ports.";
    if (c.action === "write" && c.mutation) {
      const m = c.mutation, owner = writeTarget(doc, c);
      if (!owner || !lineage(doc.cards, owner).some((o) => o.id === m.owner && o.rows.some((r) => r.id === m.field && isEntityField(r) && r.type === m.type)))
        return "Select a writable field on the connected target.";
      if ("held" in m) {
        const row = cards.get(m.owner)?.rows.find((r) => r.id === m.field);
        if (!row || !heldWays(row).includes(m.way)) return "Choose how the field changes.";
      } else if (m.way !== "becomes" && m.value < 0) return "Use a positive amount for gain or loss.";
    }
  }
  const occupied = new Set<string>();
  for (const w of doc.wires) {
    const s = cards.get(w.source), t = cards.get(w.target);
    if (!s?.effectId && !s?.action && !t?.action && !t?.effectId) continue;
    const out = s?.rows.find((r) => r.id === w.sourceHandle && r.group === "Outputs");
    const dest = t?.rows.find((r) => r.id === w.targetHandle && r.group === "Inputs");
    if (!s || !t || !out || !dest || s === t) return "Invalid action connection.";
    if (s.effectId && (!t.action || dest.name !== "effect")) return "Connect an Effect to Request save or Apply effect.";
    if (dest.type !== "Any" && !goesAs(doc.cards, out.type, dest.type)) return "Connect a " + dest.type + " to " + dest.name + ".";
    if (!t.action) continue;
    const key = JSON.stringify([t.id, dest.id]);
    if (occupied.has(key)) return "Only one connection per action input.";
    occupied.add(key);
    if (dest.name === "effect" && !s.effectId) return "Use an Effect from the library.";
    if (t.action === "write" && dest.name === "target" && !writeTarget(doc, t)) return "Connect an identifiable entity to target.";
    if (t.action === "apply" && dest.name === "when") {
      if (s.action !== "save" || out.name !== "fail") return "Connect Request save.fail to Apply effect.when.";
      if (!same(input(s.id, s.rows[1].id), input(t.id, t.rows[2].id))) return "Use the same Effect output for both steps.";
      if (!same(input(s.id, s.rows[0].id), input(t.id, t.rows[1].id))) return "Use the same Creature output for both steps.";
    }
  }
}

function typeProblem(doc: Diagram): string | undefined {
  const granted = grantProblem(doc);
  if (granted) return granted;
  const cards = new Map(doc.cards.map((c) => [c.id, c]));
  const lists = new Set<string>();
  for (const c of doc.cards) {
    if (c.list && (c.kind !== "enum" || lists.has(c.list))) return "Each list is drawn by one enum.";
    if (c.list) lists.add(c.list);
    if (c.kindOf) {
      if (c.kind !== "entity" || cards.get(c.kindOf)?.kind !== "entity") return `${c.name} is a kind of something that's no longer on the canvas.`;
      const [, ...above] = lineage(doc.cards, c);
      if (c.kindOf === c.id || above.some((a) => a.kindOf === c.id)) return `${c.name} can't be a kind of itself.`;
      const had = above.flatMap((a) => a.rows.filter((r) => r.group !== "Handles").map((r) => ({ a, r })));
      for (const r of c.rows.filter((x) => x.group !== "Handles")) {
        const part = (x: typeof r) => (x.group === "Publishes" || x.group === "Grants" || x.group === "Commands" ? x.group : "Fields");
        const twice = had.find((h) => part(h.r) === part(r) && h.r.name.trim().toLowerCase() === r.name.trim().toLowerCase());
        if (twice) return `${c.name} already has ${twice.r.name}, from ${twice.a.name}. Give its own another name.`;
      }
    }
    for (const r of c.rows) {
      if ((c.kind === "enum") !== (r.group === "Values")) return "Only an enum holds values.";
      const t = r.fieldType;
      if (t && (c.kind !== "entity" || r.group !== "Fields")) return "Only an entity's field has a chosen type.";
      const held = t?.kind === "list" ? t.of : t;
      if (r.grantor && t?.kind !== "entity" && t?.kind !== "oneOf") return `${c.name}'s ${r.name} can't be what grants it: choose an entity.`;
      if (r.opens && !(t?.kind === "primitive" && t.name === "Boolean")) return `${c.name}'s ${r.name} can't say whether it's open: choose Boolean.`;
      if (r.stopsArea && !(t?.kind === "map" && t.value.kind === "primitive" && t.value.name === "Boolean")) return `${c.name}'s ${r.name} can't say what stops its area: choose a Map to Boolean.`;
      if (r.inUse && !typeUses(t).some((u) => u.kind === "entity")) return `${c.name}'s ${r.name} doesn't hold anything that can be equipped.`;
      if (held?.kind === "oneOf" && new Set(held.of).size < 2) return `${c.name}'s ${r.name} is one of several entities: choose at least two.`;
      if (typeUses(t).some((u) => cards.get(u.id)?.kind !== u.kind)) return `${c.name}'s ${r.name} has a type that's no longer on the canvas.`;
      if (t?.kind === "map" && t.match) {
        const is = t.value.kind === "entity" ? lineage(doc.cards, cards.get(t.value.id)!).flatMap((x) => x.rows).find((x) => x.id === t.match)?.fieldType : undefined;
        if (is?.kind !== "enum" || is.id !== t.key) return `${c.name}'s ${r.name} matches its key to a field that's gone or holds something else. Choose the match again.`;
      }
      if (r.ref && cards.get(r.ref)?.kind === "enum") return "Use an enum as a field's type, not a relationship.";
    }
  }
  if (doc.wires.some((w) => [w.source, w.target].some((id) => cards.get(id)?.kind === "enum"))) return "An enum has no connections.";
}

/** One of the system's own conditions, filters or formulas, used as one block. */
export const isPiece = (c?: { condition?: string; filter?: string; formula?: string }) => !!(c?.condition || c?.filter || c?.formula);
// The old list Filter and two-port predicate remain readable until explicitly upgraded.
export const Diagram = graph.superRefine((doc, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: "custom", message });
  const definitions = new Set(doc.conditions?.map((d) => d.id));
  if (definitions.size !== (doc.conditions?.length ?? 0)) fail("Duplicate condition definition.");
  const cards = new Map(doc.cards.map((c) => [c.id, c]));
  const occupied = new Set<string>();
  for (const c of doc.cards) {
    if (c.operation === "If / else") {
      const ins = c.rows.filter((r) => r.group === "Inputs"), outs = c.rows.filter((r) => r.group === "Outputs");
      // A value and its cases; a yes or no for each case, and one for none of them.
      if (c.kind !== "step" || ins.length < 2 || outs.length !== ins.length || ins.length + outs.length !== c.rows.length || new Set(c.rows.map((r) => r.id)).size !== c.rows.length || outs.some((r) => r.type !== "Boolean")) return fail("Invalid step ports.");
    }
    if (isPiece(c)) {
      const outs = c.rows.filter((r) => r.group === "Outputs");
      if (c.kind !== "step" || c.operation !== (c.filter ? "Filter list" : c.formula ? "Formula" : "Condition") || [c.condition, c.filter, c.formula].filter(Boolean).length > 1 || c.conditionId || c.filterBy || c.each || c.effectId || c.action ||
          c.rows.some((r) => r.group !== "Inputs" && r.group !== "Outputs") || new Set(c.rows.map((r) => r.id)).size !== c.rows.length ||
          outs.length !== (!c.filter && outs[0]?.type === "Boolean" && outs[1]?.name === "false" && outs[1].type === "Boolean" ? 2 : 1) || (c.filter ? outs[0].name !== (outs[0].type.endsWith("[]") ? "matches" : "match") : outs[0].name !== "result" || (!c.formula && outs[0].type !== "Boolean"))) return fail("Invalid step ports.");
      continue;
    }
    if (!c.conditionId && !c.filterBy && !c.each) continue;
    if (c.conditionId && (!definitions.has(c.conditionId) || c.filterBy) || c.each && (c.filterBy || c.conditionId))
      return fail("Invalid condition reference.");
    const signature = c.each
      ? ["Inputs:collection:Any[]", "Outputs:current:" + c.rows[1]?.type, "Outputs:done:Signal"]
      : c.conditionId
        ? c.rows.length === 2
          ? ["Inputs:area:Area", "Outputs:test:Predicate<Creature>"]
          : ["Inputs:creature:Creature", "Inputs:area:Area", "Outputs:result:Boolean"]
        : c.filterBy === "item"
          ? ["Inputs:item:" + c.rows[0]?.type, "Inputs:condition:Boolean", "Outputs:passed:" + c.rows[0]?.type]
          : ["Inputs:list:Creature[]", "Inputs:condition:Predicate<Creature>", "Outputs:matches:Creature[]"];
    if (c.kind !== "step" || c.operation !== (c.each ? "For each" : c.conditionId ? "Condition" : "Filter") ||
        c.rows.length !== signature.length || new Set(c.rows.map((r) => r.id)).size !== signature.length ||
        c.rows.some((r, i) => [r.group, r.name, r.type].join(":") !== signature[i])) return fail("Invalid step ports.");
  }
  for (const w of doc.wires) {
    const s = cards.get(w.source), t = cards.get(w.target);
    if (!isPiece(t) && !isPiece(s) && !t?.conditionId && !t?.filterBy && !s?.conditionId && !s?.filterBy && !s?.each && !t?.each) continue;
    const out = s?.rows.find((r) => r.id === w.sourceHandle && r.group === "Outputs");
    const input = t?.rows.find((r) => r.id === w.targetHandle && r.group === "Inputs");
    if (!out || !input || s === t) return fail("Invalid step connection.");
    if (t && isPiece(t) || t?.conditionId || t?.filterBy || t?.each) {
      const key = JSON.stringify([t.id, input.id]);
      const typed = t.each ? itemType(doc.cards, out) === t.rows[1].type : goesAs(doc.cards, out.type, input.type) || (!!(isPiece(t) || t.filterBy === "item") && input.type === "Any");
      if (!typed || occupied.has(key) || (t.filterBy === "condition" && input.name === "condition" && !s?.conditionId))
        return fail("Expected one correctly typed connection per input.");
      occupied.add(key);
    }
    if (s?.conditionId && s.rows.length === 2 && (t?.filterBy !== "condition" || input.name !== "condition"))
      return fail("Legacy tests require a list Filter.");
    if ((s?.filterBy === "item" || isPiece(s) || s?.each || (s?.conditionId && s.rows.length === 3)) &&
        !t?.each && !goesAs(doc.cards, out.type, input.type) && input.type !== "Any" && out.type !== "Any")
      return fail("The connected port types do not match.");
  }
  const problem = gateProblem(doc) ?? actionProblem(doc) ?? typeProblem(doc);
  if (problem) fail(problem);
});
export const SaveDiagram = z.object({ diagram: Diagram.transform(unifyFields), revision: z.number().int().positive() });
