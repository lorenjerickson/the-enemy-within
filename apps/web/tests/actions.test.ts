import assert from "node:assert/strict";
import test from "node:test";
import { Diagram } from "@wanderlust/contracts";
import { actionEventOf, grantProblem, heldWays } from "@wanderlust/contracts/diagram";
import { bind, COMES, entity, grant, inherited, lengths, needsArea, prune, renameCard, row, setComes, startFields, step, type Card } from "../lib/diagram";
import { doingWords } from "../lib/declare";
import { setFieldType } from "../lib/field-types";
import { editableDiagram, propertyChoices } from "../lib/properties";
import { ruleOffers } from "../lib/rule-offers";
import { termsWords, logLine } from "../lib/runWords";
import { along, goingOn, lengthOf } from "../lib/walkView";

/** Beast and its kind Hound are tokens; Bark is an action with a number of seconds, Howl a kind of it. */
function drawing() {
  const beast = entity("Beast", 0, 0), hound = entity("Hound", 0, 0), bark = entity("Bark", 0, 0), howl = entity("Howl", 0, 0), rock = entity("Rock", 0, 0);
  Object.assign(beast, { stands: "creatures" }); Object.assign(hound, { stands: "characters", kindOf: beast.id }); howl.kindOf = bark.id;
  const doc: Diagram = { version: 1, cards: [beast, hound, bark, howl, rock], wires: [] };
  const long = row("Fields", "seconds"), at = row("Fields", "at"), loud = row("Fields", "loud");
  setFieldType(doc, long, { kind: "primitive", name: "Number" }); setFieldType(doc, at, { kind: "entity", id: beast.id }); setFieldType(doc, loud, { kind: "primitive", name: "Boolean" });
  bark.rows.push(long, at, loud, row("Publishes", "barking"));
  return { doc, beast, hound, bark, howl, rock, long, at, loud, barking: bark.rows.at(-1)! };
}

test("saying an event comes every second makes its entity an action, with who does it and how long it lasts", () => {
  const { doc, bark, howl, long, barking, loud, at } = drawing();
  assert.deepEqual(startFields(doc, bark).map((f) => f.typed), ["Number", "entity", "Boolean"]);
  setComes(doc, bark, barking, "second");
  assert.equal(COMES.second, "Every second of this action");
  // One for when it completes does too, with the same seconds.
  const only = drawing(), end = row("Publishes", "struck"); only.rock.rows.push({ ...row("Fields", "seconds"), type: "Number" }, end); setComes(only.doc, only.rock, end, "completes"); prune(only.doc);
  assert.deepEqual([end.lasts, actionEventOf(only.doc.cards, only.rock)], [only.rock.rows.find((r) => r.name === "seconds")!.id, end]);
  assert.deepEqual([barking.type, barking.lasts, lengths(doc, howl).map((r) => r.name)], ["action:Bark, who:Beast", long.id, ["seconds"]]);
  setComes(doc, bark, barking, "second");
  assert.equal(barking.type, "action:Bark, who:Beast", "said once");
  bark.values = { [long.id]: 6 }; howl.values = { [loud.id]: true };
  assert.deepEqual(startFields(doc, howl).map((f) => [f.name, f.typed, f.own, f.from]), [["seconds", "Number", undefined, "6, from Bark"], ["at", undefined, undefined, undefined], ["loud", "Boolean", true, undefined]]);
  assert.ok(Diagram.safeParse(doc).success);
  bark.rows = bark.rows.filter((r) => r !== long); prune(doc);
  assert.deepEqual([bark.values, howl.values], [undefined, { [loud.id]: true }], "a value goes with its field");
  assert.ok(at);
});

test("an entity is wired to the actions it grants, and its kinds get them; any entity can be granted, and nothing else", () => {
  const { doc, beast, hound, bark, howl, rock, barking } = drawing();
  setComes(doc, bark, barking, "second");
  assert.equal(grant(doc, beast, bark), undefined);
  assert.equal(grant(doc, beast, bark), "Beast already grants Bark.");
  assert.equal(grant(doc, hound, bark), "Hound already grants Bark, from Beast.");
  assert.equal(grant(doc, hound, howl), undefined);
  assert.equal(grant(doc, beast, rock), undefined, "nothing says yet what an action is");
  assert.equal(grant(doc, beast, step("Constant", 0, 0)), "Only an entity can be granted.");
  assert.deepEqual(inherited(doc, hound).filter((x) => x.r.group === "Grants").map((x) => [x.from.name, x.r.name]), [["Beast", "Bark"], ["Beast", "Rock"]]);
  renameCard(doc, bark, "Yap");
  assert.deepEqual(beast.rows.find((r) => r.group === "Grants")!.name, "Yap");
  assert.deepEqual([grantProblem(doc), Diagram.safeParse(doc).success], [undefined, true]);
  setComes(doc, bark, barking, undefined);
  assert.deepEqual([grantProblem(doc), Diagram.safeParse(doc).success], [undefined, true]);
});

test("a rule reads where a token is, from the entity itself, unless it has a position of its own", () => {
  const { doc, beast, rock, bark, barking } = drawing();
  setComes(doc, bark, barking, "second");
  const rule = bind(doc, bark, barking, beast), read = step("Read property", 0, 0);
  doc.cards.push(read);
  const from = (type: string) => { doc.wires = [...doc.wires.filter((w) => w.target !== read.id), { id: "w", source: rule.id, sourceHandle: rule.rows.find((r) => r.type === type)!.id, target: read.id, targetHandle: read.rows[0]!.id }]; return propertyChoices(doc, read).filter((c) => c.name === "position").map((c) => [c.label, c.type, c.path.field]); };
  assert.deepEqual(from("Beast"), [["Beast.position", "Position", "$position"]]);
  assert.deepEqual(from("Bark"), []);
  const own = row("Fields", "position"); setFieldType(doc, own, { kind: "primitive", name: "Position" }); beast.rows.push(own);
  assert.deepEqual(from("Beast"), [["Beast.position", "Position", own.id]]);
  assert.ok(rock);
});

test("commands are named as commands, and a move drawn before keeps its connections", () => {
  const commands = ruleOffers({ conditions: [], filters: [], formulas: [] }, []).find(([g]) => g === "Commands")![1];
  assert.deepEqual(commands.map((o) => o.label), ["Change Value", "Give Command", "Interrupt Action", "Move Token", "Publish Event", "Refuse", "Request Roll", "Set Order"]);
  const old = step("Ask to move", 0, 0), ids = old.rows.map((r) => r.id);
  old.rows[2]!.name = "thing"; old.rows.at(-1)!.name = "asked";
  const [now] = editableDiagram({ version: 1, cards: [old as Card], wires: [] }).cards;
  assert.deepEqual([now!.rows.map((r) => r.id), now!.rows[2]!.name, now!.rows.at(-1)!.name], [ids, "mover", "moved"]);
});

test("seconds of one walk are played as one, and what an action did is said once it's over", () => {
  const walk = (x: number, to: number, start: number) => ({ path: [{ x, y: 0 }, { x: to, y: 0 }], feetPerSecond: to - x, length: to - x, start });
  const next = goingOn(walk(0, 10, 0), walk(10, 20, 900));
  assert.deepEqual([next.path[0], next.path.at(-1), Math.round(next.length)], [{ x: 9, y: 0 }, { x: 20, y: 0 }, 11]);
  assert.ok(Math.abs(along(next, 1).at.x - 20) < 1e-9 && lengthOf(next.path) === next.length, "there when that second is over");
  assert.equal(goingOn(walk(0, 10, 0), walk(10, 20, 1000)).path.length, 2);
  assert.deepEqual(goingOn(walk(0, 10, 0), walk(50, 60, 500)).path[0], { x: 50, y: 0 }, "put somewhere else: no walk there");
  const e = (what: object) => logLine({ position: 1, at: "", gameTime: 0, by: null, visibility: "gm", what: { type: "action", name: "Ada", what: "Bark", gave: [], seconds: 6, feet: 0, ...what } } as never);
  assert.deepEqual([e({ how: "started", gave: ["Bo"] }), e({ how: "completed", feet: 60 }), e({ how: "interrupted", seconds: 1 })], ["Ada: Bark (Bo)", "Ada: Bark is done after 6 seconds, 60 ft", "Ada: Bark was interrupted after 1 second"]);
  assert.equal(doingWords({ words: "Bark", second: 3, seconds: 6 }), "Bark: 3 of 6 seconds");
});

test("what an entity starts with: by a map's keys, an entity that brings its own, from what it's a kind of, and gone with what it's about", () => {
  const { doc, beast, hound, rock } = drawing();
  const way = { ...entity("Way", 0, 0), kind: "enum" as const, rows: [row("Values", "walk"), row("Values", "swim")] }; doc.cards.push(way);
  const speeds = row("Fields", "speeds"), den = row("Fields", "den"), size = row("Fields", "size");
  setFieldType(doc, speeds, { kind: "map", key: way.id, value: { kind: "primitive", name: "Number" } }); setFieldType(doc, den, { kind: "entity", id: rock.id }); setFieldType(doc, size, { kind: "primitive", name: "Number" });
  rock.rows.push(size); beast.rows.push(speeds, den); den.inUse = true;
  const walk = `${speeds.id}/${way.rows[0]!.id}`, swim = `${speeds.id}/${way.rows[1]!.id}`;
  beast.values = { [walk]: 5, [den.id]: rock.id }; hound.values = { [walk]: 8 };
  assert.deepEqual(startFields(doc, hound).map((f) => [f.name, f.typed, f.own, f.from]), [["speeds · walk", "Number", 8, "5, from Beast"], ["speeds · swim", "Number", undefined, undefined], ["den", "entity", undefined, "Rock, from Beast"]]);
  prune(doc);
  assert.deepEqual([beast.values, hound.values, den.inUse, Diagram.safeParse(doc).success], [{ [walk]: 5, [den.id]: rock.id }, { [walk]: 8 }, true, true]);
  way.rows.shift(); setFieldType(doc, den, { kind: "primitive", name: "Number" }); hound.values![swim] = 2; prune(doc);
  assert.deepEqual([beast.values, hound.values, den.inUse], [undefined, { [swim]: 2 }, undefined]);
  assert.equal(logLine({ position: 1, at: "", gameTime: 0, by: null, visibility: "gm", what: { type: "value", name: "Bo", what: "Health", from: 10, to: 7 } } as never), "Bo: Health 10 → 7");
});

test("Request Roll's ports and words, and what grants an action is never asked for", () => {
  const roll = step("Request Roll", 0, 0);
  assert.deepEqual(roll.rows.map((r) => r.name + ":" + r.type), ["when:Signal", "if:Boolean", "roll:Dice formula", "who:Any", "rolled:Signal", "total:Number"]);
  const said = (what: object) => logLine({ position: 1, at: "", gameTime: 0, by: null, visibility: "gm", what: { type: "rule-roll", name: "Bo", label: "Balance", formula: "2d6", total: null, ...what } } as never);
  assert.deepEqual([said({ how: "asked" }), said({ how: "rolled", total: 9 }), said({ how: "dropped" })], ["Bo has a roll to make: Balance (2d6)", "Bo rolled Balance: 9", "You dropped Bo’s Balance: nothing came of it"]);
  assert.equal(termsWords([{ term: "2d6", faces: [3, 4] }, { term: "-1d4", faces: [2] }, { term: "3" }]), "2d6 [3, 4] - 1d4 [2] + 3");
  const { doc, bark, rock, barking } = drawing(), from = row("Fields", "from"); setComes(doc, bark, barking, "second"); bark.rows.push(from); setFieldType(doc, from, { kind: "entity", id: rock.id }); from.grantor = true;
  assert.ok(!startFields(doc, bark).some((f) => f.name === "from"));
  prune(doc); assert.equal(from.grantor, true);
  setFieldType(doc, from, { kind: "primitive", name: "Number" }); prune(doc); assert.equal(from.grantor, undefined);
});

test("saying an event comes when someone enters an area has it carry the area and who it is, and asks which areas those are", () => {
  const { doc, beast, rock } = drawing(), hit = row("Publishes", "stumbled over");
  rock.rows.push(hit);
  setComes(doc, rock, hit, "enters");
  assert.deepEqual([hit.type, hit.lasts, needsArea(doc, rock, hit)], ["rock:Rock, who:Beast", undefined, true]);
  // A kind of it that's an area will do; an area is never who something happens to.
  const boulder = entity("Boulder", 0, 0); Object.assign(boulder, { stands: "hazards", kindOf: rock.id }); doc.cards.unshift(boulder);
  assert.equal(needsArea(doc, rock, hit), false);
  setComes(doc, rock, hit, undefined); hit.type = "";
  setComes(doc, rock, hit, "inside");
  assert.deepEqual([hit.type, beast.stands], ["rock:Rock, who:Beast", "creatures"]);
});

test("a change of what a field holds takes that, and a map's key; a list starts with things and has one more or fewer", () => {
  const { doc, beast, rock } = drawing(), color = step("Enum", 0, 0), pack = row("Fields", "pack"), hands = row("Fields", "hands");
  Object.assign(color, { kind: "enum", name: "Color", operation: undefined, rows: [row("Values", "red")] }); doc.cards.push(color);
  setFieldType(doc, pack, { kind: "list", of: { kind: "entity", id: rock.id } }); setFieldType(doc, hands, { kind: "map", key: color.id, value: { kind: "entity", id: rock.id } });
  beast.rows.push(pack, hands); prune(doc);
  assert.deepEqual([pack.type, hands.type, heldWays(pack), heldWays(hands)], ["List of Rock", "Map of Color to Rock", ["gain", "lose"], ["becomes", "nothing"]]);
  beast.values = { [pack.id + "/1"]: rock.id }; prune(doc);
  assert.deepEqual(startFields(doc, beast).filter((f) => f.key.startsWith(pack.id)).map((f) => [f.name, f.own]), [["pack · 1", rock.id], ["pack · 2", undefined]]);
  const write = step("Change value", 0, 0), from = step("Read property", 0, 0); doc.cards.push(write, from);
  const beastOut = { ...row("Outputs", "beast"), type: "Beast" }; from.rows.push(beastOut);
  doc.wires.push({ id: "w", source: from.id, sourceHandle: beastOut.id, target: write.id, targetHandle: write.rows[0]!.id });
  const ports = () => { prune(doc); return write.rows.map((r) => r.name + ":" + r.type).join(" "); };
  write.mutation = { owner: beast.id, field: hands.id, type: hands.type, held: true, way: "becomes" };
  assert.equal(ports(), "target:Any when:Signal if:Boolean value:Rock for:Color changed:Signal");
  write.mutation = { ...write.mutation, way: "nothing" } as never;
  assert.equal(ports(), "target:Any when:Signal if:Boolean for:Color changed:Signal");
  write.mutation = { owner: beast.id, field: pack.id, type: pack.type, held: true, way: "gain" };
  assert.equal(ports(), "target:Any when:Signal if:Boolean value:Rock changed:Signal");
});
