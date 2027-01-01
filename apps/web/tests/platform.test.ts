/** What every system has: Platform, and the app's users, systems, worlds, campaigns and runs. */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Diagram } from "@wanderlust/contracts";
import { isAppRow, joinedEvent } from "@wanderlust/engine/system/platform";
import { addRule, type Card, entity, handleEvent, implement, prune, readsFor, row, withOwn } from "../lib/diagram";
import { removalProblem } from "../lib/field-types";

const of = (cards: Card[] = []) => withOwn({ version: 1, cards, wires: [] } as unknown as Diagram);
const the = (doc: Diagram, app: string) => doc.cards.find((c) => c.app === app)!;
const says = (c: Card) => c.rows.map((r) => `${r.name}: ${r.type}`);
const holding = (name: string, card: Card, more = {}) => ({ ...row("Fields", name, card.name), fieldType: { kind: "entity", id: card.id }, ...more }) as never;

test("a new system has them all, connected, and nothing else", () => {
  const doc = of();
  assert.deepEqual(doc.cards.map((c) => c.name), ["User", "System", "World", "Campaign", "Run", "Location", "Level", "Light", "Light Effect", "Flicker", "Color Change", "Toggle", "Range Change", "Falloff Change", "Blocking Type", "Map Structure", "Door", "Window", "Wall", "Level Transition", "Hazard", "Trigger", "Terrain", "Creature", "Character", "Token", "Controller", "Placement", "Item", "Loot", "Discovery", "Disclosed Description", "Loot Type", "Grant", "Knowledge", "Objective", "Modifier", "Recipient", "Veracity Type", "Modifier Type", "Item Use", "Audience", "Effect", "Audio Effect", "Visual Effect", "Effect Layer", "Effect Type", "Layer Shape", "Cue", "Platform"]);
  assert.deepEqual([the(doc, "user"), the(doc, "system"), the(doc, "world"), the(doc, "campaign"), the(doc, "run"), the(doc, "location"), the(doc, "level")].map(says), [[], [], ["system: System", "characters: List of Character", "creatures: List of Creature", "items: List of Item", "effects: List of Effect"], ["world: World", "starting level: Level", "starting area: Area", "characters: List of Character"], ["campaign: Campaign", "characterJoined: run:Run, character:Character", "stateChanged: run:Run"], ["levels: List of Level"], ["picture: Media", "scale: Number", "backgroundColor: Color", "illuminationLevel: Number", "lights: List of Light", "structures: List of Map Structure", "hazards: List of Hazard", "terrain: List of Terrain", "creatures: List of Creature", "placements: List of Placement"]]);
  assert.deepEqual(["light", "lightEffect", "flicker", "colorChange", "toggle", "rangeChange", "falloffChange"].map((is) => says(the(doc, is))), [["name: Text", "on: Boolean", "area: Area", "color: Color", "fallOff: Number", "effects: List of Light Effect"], ["speed: Number", "steady: Boolean"], ["strength: Number"], ["colors: List of Color", "duration: Number"], ["duration: Number"], ["strength: Number"], ["strength: Number"]]);
  assert.deepEqual(["blockingType", "mapStructure", "door", "window", "wall", "levelTransition", "hazard", "trigger", "terrain"].map((is) => says(the(doc, is))), [["movement: ", "vision: ", "hearing: ", "smell: ", "light: "], ["blocks: Map of Blocking Type to Boolean"], ["line: Line", "openable: Boolean", "open: Boolean", "locked: Boolean"], ["line: Line", "openable: Boolean", "open: Boolean", "locked: Boolean"], ["line: Line"], ["line: Line", "from: Level", "to: Level", "bidirectional: Boolean"], ["name: Text", "area: Area", "blockedBy: Map of Blocking Type to Boolean", "blocks: Map of Blocking Type to Boolean", "triggers: List of Trigger"], ["name: Text", "area: Area"], ["name: Text", "area: Area", "blocks: Map of Blocking Type to Boolean"]]);
  assert.deepEqual(says(the(doc, "cue")), ["trigger: Trigger", "effect: Effect"]);
  assert.deepEqual(["effect", "audioEffect", "visualEffect", "effectType", "layerShape"].map((is) => says(the(doc, is))), [["name: Text", "type: Effect Type", "blockedBy: Map of Blocking Type to Boolean", "blocks: Map of Blocking Type to Boolean"], ["media: Media", "loops: Boolean", "volume: Number", "fallOff: Number"], ["intensity: Number", "fallOff: Number", "layers: List of Effect Layer"], ["visual: ", "audio: "], ["dot: ", "soft dot: ", "streak: ", "shard: ", "ring: ", "zigzag: "]]);
  assert.deepEqual(["placement", "item", "loot", "discovery", "disclosedDescription", "lootType"].map((is) => says(the(doc, is))), [["thing: One of Item, Loot, Discovery", "position: Position"], ["name: Text", "description: Disclosed Description", "discoveries: List of Discovery"], ["value: Number", "type: Loot Type", "description: Disclosed Description"], ["name: Text", "description: Disclosed Description", "grants: List of Grant", "trigger: Trigger", "revealed when: Item Use", "revealed to: Audience", "cues: List of Cue"], ["public: Text", "private: Text", "revealed: Text"], ["copper: ", "silver: ", "gold: "]]);
  assert.ok(doc.cards.filter((c) => c.kindOf).every((c) => c.kindOf === the(doc, c.app === "character" ? "creature" : ["door", "window", "wall", "levelTransition"].includes(c.app!) ? "mapStructure" : ["audioEffect", "visualEffect"].includes(c.app!) ? "effect" : "lightEffect").id));
  assert.deepEqual(says(the(doc, "platform")), ["users: List of User", "admin: User", "systems: List of System", "worlds: List of World", "worldReady: world:World, gmUser:User", "createWorld: system:System, gmUser:User", "startWorld: world:World"]);
  assert.equal(withOwn(doc), doc);
  for (const c of doc.cards) assert.match(removalProblem(doc, c)!, /is the app’s own, so it can’t be removed/);
  assert.ok(isAppRow(the(doc, "world"), the(doc, "world").rows[0]!));
});

test("one that was drawn already is that one, with all that's on it; an action called Run isn't", () => {
  const user = entity("User", 0, 0), world = entity("World", 0, 0, [holding("owner", user)]), run = { ...entity("Run", 0, 0, [{ ...row("Publishes", "running"), comes: "second" } as never]) };
  const doc = of([user, world, run]);
  assert.deepEqual([the(doc, "user").id, the(doc, "world").id], [user.id, world.id]);
  assert.deepEqual(says(the(doc, "world")), ["system: System", "owner: User", "characters: List of Character", "creatures: List of Creature", "items: List of Item", "effects: List of Effect"]);
  assert.deepEqual([doc.cards.find((c) => c.id === run.id)!.app, the(doc, "run").name], [undefined, "Run 2"]);
});

test("a Location and a Map Level drawn already are those, and the fields the engine reads are theirs by the names they had", () => {
  const typed = (name: string, type: string) => ({ ...row("Fields", name, type), fieldType: { kind: "primitive", name: type } }) as never;
  const level = entity("Map Level", 0, 0, [typed("name", "Text"), typed("backgroundImage", "Media"), typed("scale", "Number")]), map = entity("Map", 0, 0, [{ ...row("Relationships", "levels", "Map Level[]"), ref: level.id } as never]), place = entity("Location", 0, 0, [typed("name", "Text"), { ...row("Relationships", "floors", "Map Level[]"), ref: level.id } as never]);
  const doc = of([level, map, place]), l = the(doc, "level"), at = the(doc, "location");
  assert.deepEqual([l.id, l.name, at.id], [level.id, "Level", place.id]);
  assert.deepEqual([says(l), says(at), says(doc.cards.find((c) => c.id === map.id)!)], [["name: Text", "backgroundImage: Media", "scale: Number", "backgroundColor: Color", "illuminationLevel: Number", "lights: List of Light", "structures: List of Map Structure", "hazards: List of Hazard", "terrain: List of Terrain", "creatures: List of Creature", "placements: List of Placement"], ["name: Text", "floors: List of Level"], ["levels: Level[]"]]);
  assert.deepEqual([l.rows.map((r) => isAppRow(l, r)), at.rows.map((r) => isAppRow(at, r)), l.rows.map((r) => r.id)], [[false, true, true, true, true, true, true, true, true, true, true], [false, true], [...level.rows.map((r) => r.id), "app-level-background", "app-level-illumination", "app-level-lights", "app-level-structures", "app-level-hazards", "app-level-terrain", "app-level-creatures", "app-level-placements"]]);
  assert.equal(withOwn(doc), doc);
});

test("a Light and a Light Effect drawn already are those, with the fields the engine reads by the names they had; what they said they were for is gone", () => {
  const typed = (name: string, type: string, more = {}) => ({ ...row("Fields", name, type), fieldType: { kind: "primitive", name: type }, ...more }) as never, many = (name: string, to: Card) => ({ ...row("Relationships", name, to.name + "[]"), ref: to.id }) as never;
  const effect = { ...entity("Light Effect", 0, 0, [typed("type", "Text", { effect: "does", does: { a: "dims" } }), typed("name", "Text")]), template: true }, light = { ...entity("Light", 0, 0, [typed("area", "Area"), typed("color", "Color", { light: "color" }), typed("fallOff", "Number"), typed("reach", "Number"), many("effect", effect)]), onMap: true };
  const level = entity("Level", 0, 0, [typed("illuminationLevel", "Number", { light: "without" }), typed("scale", "Number"), typed("backgroundColor", "Color"), many("lights", light)]), place = entity("Location", 0, 0, [many("levels", level)]);
  const doc = of([effect, light, level, place]), l = the(doc, "light"), e = the(doc, "lightEffect"), at = the(doc, "level");
  assert.deepEqual([l.id, e.id, l.onMap, e.template], [light.id, effect.id, true, true]);
  assert.deepEqual([l, e, at].map((c) => c.rows.map((r) => `${r.name}: ${r.type}${isAppRow(c, r) ? " *" : ""}`)), [["area: Area *", "color: Color *", "fallOff: Number *", "reach: Number", "effect: List of Light Effect *", "name: Text *", "on: Boolean *"], ["type: Text", "name: Text", "speed: Number *", "steady: Boolean *"], ["illuminationLevel: Number *", "scale: Number *", "backgroundColor: Color *", "lights: List of Light *", "picture: Media *", "structures: List of Map Structure *", "hazards: List of Hazard *", "terrain: List of Terrain *", "creatures: List of Creature *", "placements: List of Placement *"]]);
  assert.deepEqual([l.rows.slice(0, 5).map((r) => r.id), e.rows[0]!.effect, "does" in e.rows[0]!, the(doc, "flicker").kindOf], [light.rows.map((r) => r.id), undefined, false, effect.id]);
  assert.equal(withOwn(doc), doc);
});

test("the color around a level's picture is the field a designer had for it, as text or as a color; one that's something else stays theirs", () => {
  const typed = (name: string, type: string) => ({ ...row("Fields", name, type), fieldType: { kind: "primitive", name: type } }) as never;
  const level = (...rows: never[]) => { const l = entity("Map Level", 0, 0, [typed("name", "Text"), ...rows]), doc = of([l]), at = the(doc, "level"); assert.equal(withOwn(doc), doc); return at.rows.filter((r) => /colou?r/i.test(r.name)).map((r) => `${r.name}: ${r.type}${isAppRow(at, r) ? " *" : ""}`); };
  assert.deepEqual(level(typed("backgroundColor", "Text")), ["backgroundColor: Color *"]);
  assert.deepEqual(level(typed("Background Colour", "Color"), typed("trim color", "Color")), ["Background Colour: Color *", "trim color: Color"]);
  assert.deepEqual(level(typed("backgroundColor", "Number")), ["backgroundColor: Number", "mapBackgroundColor: Color *"]);
});

test("a Number that was added and never had its type changed is the one the app reads, on every entity", () => {
  const light = entity("Light", 0, 0, [row("Fields", "fallOff", "Number")]), flicker = entity("Flicker", 0, 0, [row("Fields", "strength", "Number")]), level = entity("Level", 0, 0, [row("Fields", "scale", "Number"), row("Fields", "illuminationLevel", "Number")]), place = entity("Location", 0, 0, [{ ...row("Relationships", "levels", "Level[]"), ref: level.id } as never]), doc = of([light, flicker, level, place]);
  assert.deepEqual([light, flicker, level].flatMap((c) => doc.cards.find((x) => x.id === c.id)!.rows.filter((r) => c.rows.some((o) => o.id === r.id)).map((r) => [r.name, !!r.app, r.light ?? r.effect])), [["fallOff", true, "fades"], ["strength", true, "amount"], ["scale", true, undefined], ["illuminationLevel", true, "without"]]);
  assert.deepEqual(doc.cards.flatMap((c) => c.rows.filter((r) => / 2$|^map /.test(r.name)).map((r) => c.name + "." + r.name)), []);
});

test("a level's map scale is its scale once the designer's own is gone, and stays beside it until then", () => {
  const level = entity("Level", 0, 0, [row("Fields", "scale", "Number"), { ...row("Fields", "map scale", "Number"), id: "app-level-scale", fieldType: { kind: "primitive", name: "Number" }, app: true } as never]); (level as { app?: string }).app = "level";
  const scales = (doc: Diagram) => the(doc, "level").rows.filter((r) => /scale/.test(r.name)).map((r) => [r.id, r.name]), doc = of([level]), own = level.rows[0]!.id;
  assert.deepEqual(scales(doc), [[own, "scale"], ["app-level-scale", "map scale"]]);
  assert.deepEqual(scales(withOwn({ ...doc, cards: doc.cards.map((c) => ({ ...c, rows: c.rows.filter((r) => r.id !== own) })) })), [["app-level-scale", "scale"]]);
});

test("a field the app had to number, because the designer's own had its name but held something else, gets its name when that's gone", () => {
  const typed = (name: string, type: string) => ({ ...row("Fields", name, type), fieldType: { kind: "primitive", name: type } }) as never, says = (doc: Diagram) => the(doc, "light").rows.filter((r) => /fall/i.test(r.name)).map((r) => [r.id, r.name, r.type]);
  const light = entity("Light", 0, 0, [typed("area", "Area"), typed("fallOff", "Text")]), own = light.rows[1]!.id, doc = of([light]);
  assert.deepEqual(says(doc), [[own, "fallOff", "Text"], ["app-light-fallOff", "fallOff 2", "Number"]]);
  assert.equal(withOwn(doc), doc);
  const gone = { ...doc, cards: doc.cards.map((c) => (c.app === "light" ? { ...c, rows: c.rows.filter((r) => r.id !== own) } : c)) }, now = withOwn(gone);
  assert.deepEqual(says(now), [["app-light-fallOff", "fallOff", "Number"]]);
  assert.equal(withOwn(now), now);
  assert.deepEqual(the(now, "light").rows.filter((r) => ["name", "area"].includes(r.name)).map((r) => readsFor(the(now, "light"), r)), ["Where its light falls.", "What it’s called on the map."]);
  // One of a designer's own that ends in a number keeps it.
  assert.deepEqual(says(of([entity("Light", 0, 0, [typed("area", "Area"), typed("fallOff 2", "Number")])])).map((r) => r[1]), ["fallOff 2"]);
});

test("the structures, the hazard and the enum drawn already are those, as they were filled in; a Door that's a kind of something else isn't", () => {
  const typed = (name: string, type: string, more = {}) => ({ ...row("Fields", name, type), fieldType: { kind: "primitive", name: type }, ...more }) as never, many = (name: string, to: Card) => ({ ...row("Relationships", name, to.name + "[]"), ref: to.id }) as never;
  const types = { ...entity("Blocking Type", 0, 0, ["movement", "vision", "hearing", "smell", "light"].map((n) => row("Values", n))), kind: "enum" as const }, by = (name: string, more = {}) => ({ ...row("Fields", name, "Map of Blocking Type to Boolean"), fieldType: { kind: "map", key: types.id, value: { kind: "primitive", name: "Boolean" } }, ...more }) as never;
  const made = { ...entity("Map Structure", 0, 0, [by("blocks"), typed("name", "Text")]), template: true, onMap: true }; made.values = { [`${made.rows[0]!.id}/${types.rows[4]!.id}`]: true };
  const door = { ...entity("Door", 0, 0, [typed("path", "Line"), typed("openable", "Boolean"), typed("open", "Boolean", { opens: true }), typed("locked", "Boolean")]), kindOf: made.id }, window = { ...entity("Window", 0, 0), kindOf: made.id, values: { [`${made.rows[0]!.id}/${types.rows[4]!.id}`]: false } };
  const hazard = entity("Hazard", 0, 0, [typed("area", "Area"), by("blockedBy", { stopsArea: true }), { ...row("Publishes", "entered"), comes: "enters" } as never]), level = entity("Level", 0, 0, [many("structures", made), many("hazards", hazard)]), place = entity("Location", 0, 0, [many("levels", level)]);
  const doc = of([types, made, door, window, hazard, level, place]);
  assert.deepEqual(["blockingType", "mapStructure", "door", "window", "hazard"].map((is) => the(doc, is).id), [types, made, door, window, hazard].map((c) => c.id));
  assert.deepEqual([the(doc, "mapStructure"), the(doc, "door"), the(doc, "hazard"), the(doc, "level")].map((c) => c.rows.slice(0, 4).map((r) => r.name + (isAppRow(c, r) ? " *" : ""))), [["blocks *", "name"], ["path *", "openable *", "open *", "locked *"], ["area *", "blockedBy *", "entered", "name *"], ["structures *", "hazards *", "picture *", "scale *"]]);
  assert.deepEqual([the(doc, "mapStructure").values, the(doc, "door").values, Object.entries(the(doc, "window").values!).filter(([k]) => k.includes("/"))], [made.values, undefined, Object.entries(window.values)]);
  assert.equal(withOwn(doc), doc);
  const other = entity("Furniture", 0, 0), shut = { ...entity("Door", 0, 0), kindOf: other.id }, both = of([other, shut]);
  assert.deepEqual([both.cards.find((c) => c.id === shut.id)!.app, the(both, "door").name], [undefined, "Map Door"]);
});
test("a hazard's triggers drawn already are its triggers, by the name they were given; and a trigger keeps what it has", () => {
  const typed = (name: string, type: string) => ({ ...row("Fields", name, type), fieldType: { kind: "primitive", name: type } }) as never, many = (name: string, to: Card) => ({ ...row("Relationships", name, to.name + "[]"), ref: to.id }) as never;
  const trigger = entity("Trigger", 0, 0, [typed("repeatable", "Boolean"), typed("area", "Area"), typed("name", "Text")]), hazard = entity("Hazard", 0, 0, [typed("area", "Area"), many("trigger", trigger)]);
  const doc = of([trigger, hazard]), says = (app: string) => the(doc, app).rows.map((r) => r.name + (isAppRow(the(doc, app), r) ? " *" : ""));
  assert.deepEqual([the(doc, "trigger").id, says("trigger"), says("hazard").sort()], [trigger.id, ["repeatable", "area *", "name *"], ["area *", "blockedBy *", "blocks *", "name *", "trigger *"]]);
  assert.equal(withOwn(doc), doc);
});

test("an action called Light isn't one, and a kind of the designer's own under Flicker is still a kind of Light Effect", () => {
  const cast = entity("Light", 0, 0, [{ ...row("Publishes", "lasting"), comes: "second" } as never]), doc = of([cast]);
  assert.deepEqual([doc.cards.find((c) => c.id === cast.id)!.app, the(doc, "light").name], [undefined, "Map Light"]);
  doc.cards.push({ ...entity("Candle", 0, 0), kindOf: the(doc, "flicker").id });
  assert.equal(withOwn(doc), doc);
});

test("a Level that no place has is the designer's own, like a character's", () => {
  const own = entity("Level", 0, 0, [row("Fields", "bonus", "Number")]), doc = of([own]);
  assert.deepEqual([doc.cards.find((c) => c.id === own.id)!.app, the(doc, "level").name], [undefined, "Map Level"]);
  assert.deepEqual(says(the(doc, "location")), ["levels: List of Map Level"]);
  assert.equal(withOwn(doc), doc);
});

test("what was chosen on Platform before is the app's own now, its joining event and rule too", () => {
  const joined = { ...row("Publishes", "someone came"), type: "character:Character" }, character = { ...entity("Character", 0, 0), stands: "characters" as const }, game = entity("Campaign Instance", 0, 0, [joined, row("Commands", "Ask")]), realm = entity("Realm", 0, 0);
  const listed = (id: string, name: string, card: Card, more = {}) => ({ ...row("Fields", name, "List of " + card.name), id, fieldType: { kind: "list", of: { kind: "entity", id: card.id } }, ...more });
  const before = { version: 1, cards: [character, game, realm, { ...entity("Platform", 0, 0, [listed("platform-worlds", "worlds", realm) as never, listed("platform-campaignInstances", "campaignInstances", game, { event: joined.id }) as never]), id: "platform", app: "platform" }], wires: [] } as unknown as Diagram;
  assert.equal(handleEvent(before, game, joined, game), undefined);
  addRule(before, game.rows.at(-1)!.id);
  const doc = withOwn(before), run = the(doc, "run"), rule = doc.cards.find((c) => c.operation === "Handler")!;
  assert.deepEqual([run.id, run.name, the(doc, "world").id, the(doc, "world").name, joinedEvent(doc)], [game.id, "Run", realm.id, "World", joined.id]);
  assert.deepEqual(says(run).slice(0, 2), ["campaign: Campaign", "characterJoined: run:Run, character:Character"]);
  assert.deepEqual(rule.rows.filter((r) => ["self", "run", "character"].includes(r.name)).map((r) => [r.name, r.type]), [["self", "Run"], ["run", "Run"], ["character", "Character"]]);
  assert.ok(!the(doc, "platform").rows.some((r) => r.name === "campaignInstances"));
});

test("the four from before are these, and Player is User; a system with both keeps its own Player", () => {
  const old = () => { const player = { ...entity("Player", 0, 0), app: "player" as const }; return [{ ...entity("World", 0, 0, [holding("owner", player, { app: true })]), app: "world" as const }, { ...entity("Campaign Instance", 0, 0, [holding("gm", player, { app: true }), row("Commands", "Start")]), app: "instance" as const }, player]; };
  const doc = of(old());
  assert.deepEqual([says(the(doc, "world")), says(the(doc, "run")), doc.cards.some((c) => c.name === "Player")], [["system: System", "owner: User", "characters: List of Character", "creatures: List of Creature", "items: List of Item", "effects: List of Effect"], ["campaign: Campaign", "gm: User", "Start: ", "characterJoined: run:Run, character:Character", "stateChanged: run:Run"], false]);
  const both = of([...old(), entity("User", 0, 0)]);
  assert.deepEqual([the(both, "user").name, the(both, "player").name, says(the(both, "run"))[1], removalProblem(both, the(both, "player"))], ["User", "Player", "gm: Player", undefined]);
});

test("who gives a command is a User, and joining carries whatever a player's character is called", () => {
  const doc = of([entity("Hero", 0, 0)]), world = the(doc, "world"), ask = row("Commands", "Ask"); world.rows.push(ask);
  assert.equal(implement(doc, world, ask).rows.find((r) => r.name === "player")!.type, "User");
  doc.cards.find((c) => c.name === "Hero")!.stands = "characters"; prune(doc);
  assert.equal(the(doc, "run").rows.find((r) => r.name === "characterJoined")!.type, "run:Run, character:Hero");
});

test("a field of the designer's own with the same name stays theirs when it holds something else", () => {
  const doc = of([entity("World", 0, 0, [{ ...row("Fields", "system", "Text"), fieldType: { kind: "primitive", name: "Text" } } as never])]);
  assert.deepEqual(says(the(doc, "world")), ["system: Text", "characters: List of Character", "creatures: List of Creature", "items: List of Item", "effects: List of Effect"]);
});

test("a run says when something in it changes; one the designer drew for that, by any spelling, is that one", () => {
  const drawn = withOwn({ version: 1, cards: [], wires: [] } as unknown as Diagram), run = the(drawn, "run");
  run.rows = run.rows.map((r) => (r.name === "stateChanged" ? { id: "mine", group: "Publishes", name: "state.changed", type: "" } : r)) as typeof run.rows;
  const again = the(withOwn(drawn), "run").rows.filter((r) => /state/i.test(r.name));
  assert.deepEqual(again.map((r) => [r.id, r.name, r.type, (r as { app?: boolean }).app]), [["mine", "stateChanged", "run:Run", true]]);
});

test("a Creature and a Character drawn already are those, as they are; the characters World and Campaign have are the ones by that name, and another list of them stays the designer's", () => {
  const creature = { ...entity("Creature", 0, 0, [row("Fields", "health", "Number")]), template: true, onMap: true } as Card, hero = { ...entity("Character", 0, 0, [row("Fields", "name", "Text")]), kindOf: creature.id, template: false } as Card;
  const many = (name: string) => ({ ...row("Relationships", name, "Character[]"), ref: hero.id }) as never, doc = of([creature, hero, entity("World", 0, 0, [many("villains")]), entity("Campaign", 0, 0, [many("characters")])]);
  assert.deepEqual([the(doc, "creature").id, the(doc, "character").id, the(doc, "character").template, says(the(doc, "character")), says(the(doc, "creature")), says(the(doc, "token"))], [creature.id, hero.id, false, ["controlledBy: Controller"], ["name: Text", "health: Number", "token: Token"], ["position: Position", "art: Media"]]);
  // The name a character had is what a creature has now: the same field, so what was filled in is still there.
  assert.equal(the(doc, "creature").rows[0]!.id, hero.rows[0]!.id);
  assert.deepEqual(["world", "campaign"].map((is) => the(doc, is).rows.map((r) => `${r.name}${isAppRow(the(doc, is), r) ? " *" : ""}`)), [["system *", "villains", "characters *", "creatures *", "items *", "effects *"], ["world *", "characters *", "starting level *", "starting area *"]]);
  assert.equal(withOwn(doc), doc);
  // A lone Character becomes a kind of the new Creature, and isn't copied. Two that say they're separate stay so.
  const alone = of([entity("Character", 0, 0)]);
  assert.deepEqual([the(alone, "character").kindOf, the(alone, "character").template, the(alone, "creature").template], [the(alone, "creature").id, false, true]);
  assert.equal(the(of([entity("Creature", 0, 0), entity("Character", 0, 0)]), "character").kindOf, undefined);
});

test("the one entity a system had for all of its tokens still is that, by the name it had", () => {
  const pawn = { ...entity("Pawn", 0, 0), onMap: true } as Card, doc = of([pawn]), it = doc.cards.find((c) => c.id === pawn.id)!;
  assert.deepEqual([it.name, it.app, it.stands, the(doc, "character").name], ["Pawn", undefined, "all", "Character"]);
  assert.equal(withOwn(doc), doc);
});

test("a Placement, a Discovery and Loot drawn already are those, with what the designer gave them; what loot is made of is the designer's list", () => {
  const words = entity("Disclosed Description", 0, 0, [row("Fields", "public", "Text"), row("Fields", "private", "Text"), row("Fields", "revealed", "Text")]), item = entity("Item", 0, 0, [row("Fields", "name", "Text"), holding("description", words)]), coin = { ...entity("Coin", 0, 0, [row("Values", "platinum", "")]), kind: "enum" } as Card;
  const loot = entity("Loot", 0, 0, [row("Fields", "value", "Number"), { ...row("Fields", "type", "Coin"), fieldType: { kind: "enum", id: coin.id } } as never, holding("description", words)]), clue = entity("Discovery", 0, 0, [holding("description", words), row("Fields", "secret", "Boolean")]);
  const spot = entity("Placement", 0, 0, [{ ...row("Fields", "thing", "One of Item, Loot, Discovery"), fieldType: { kind: "oneOf", of: [item.id, loot.id, clue.id] } } as never, { ...row("Fields", "position", "Position"), fieldType: { kind: "primitive", name: "Position" } } as never]);
  const doc = of([words, item, coin, loot, clue, spot]);
  assert.deepEqual(["disclosedDescription", "item", "loot", "discovery", "placement"].map((is) => the(doc, is).id), [words, item, loot, clue, spot].map((c) => c.id));
  assert.deepEqual([the(doc, "item").template, doc.cards.some((c) => c.app === "lootType"), doc.cards.find((c) => c.id === coin.id)!.rows.map((r) => r.name)], [undefined, false, ["platinum"]]);
  assert.deepEqual(["loot", "discovery", "placement"].map((is) => the(doc, is).rows.map((r) => `${r.name}${isAppRow(the(doc, is), r) ? " *" : ""}`)), [["value *", "type *", "description *"], ["description *", "secret", "name *", "grants *", "trigger *", "revealed when *", "revealed to *", "cues *"], ["thing *", "position *"]]);
  assert.equal(withOwn(doc), doc);
  for (const is of ["loot", "discovery", "placement", "disclosedDescription", "grant", "knowledge", "objective", "modifier"]) for (const r of the(doc, is).rows) if (r.app) assert.notEqual(readsFor(the(doc, is), r), "The app fills this in.");
});
