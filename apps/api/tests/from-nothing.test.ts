/** A system from nothing: only what every system has, then its entities, events, condition and rule drawn on the canvas are the system's own. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { NEW_CREATURE } from "@wanderlust/contracts";
import { loadSystem } from "@wanderlust/engine/system/interpreter";
import { setUp } from "./helpers.ts";

const port = (id: string, group: string, name: string, type = "", more = {}) => ({ id, group, name, type, ...more });
const at = { position: { x: 0, y: 0 } };
const creature = (rows: object[], name = "Creature") => ({ id: "c1", name, kind: "entity", ...at, rows });
const health = port("f1", "Fields", "health", "Number", { fieldType: { kind: "primitive", name: "Number" } });
const changed = port("e1", "Publishes", "Health changed", "creature:Creature, health before:Number"), down = port("e2", "Publishes", "Went down", "creature:Creature");
const doc = (cards: object[], wires: string[][] = []) => ({ version: 1, cards, wires: wires.map(([source, sourceHandle, target, targetHandle], i) => ({ id: "w" + i, source, sourceHandle, target, targetHandle })) });
const handles = port("h1", "Handles", "Going down", "", { ref: "c1", event: "e1" });
const steps = (condition: string, type = "Creature") => [
  { id: "when", name: "Going down", kind: "step", operation: "Handler", rule: "h1", ...at, rows: [port("event", "Inputs", "event", "Event"), port("publisher", "Outputs", "publisher", type), port("self", "Outputs", "self", type),
    port("who", "Outputs", "creature", type), port("was", "Outputs", "health before", "Number"), port("triggered", "Outputs", "triggered", "Signal")] },
  { id: "test", name: "Just went down", kind: "step", operation: "Condition", condition, ...at, rows: [port("c", "Inputs", "creature", type), port("b", "Inputs", "before", "Number"), port("r", "Outputs", "result", "Boolean")] },
  { id: "publish", name: "Went down", kind: "step", operation: "Publish event", publish: { entity: "c1", event: "e2" }, ...at, rows: [port("then", "Inputs", "when", "Signal"), port("if", "Inputs", "if", "Boolean"), port("whom", "Inputs", "creature", type)] },
];
const wires = [["c1", "h1", "when", "event"], ["when", "triggered", "publish", "then"], ["when", "who", "publish", "whom"], ["when", "who", "test", "c"], ["when", "was", "test", "b"], ["test", "r", "publish", "if"]];

async function start() {
  const t = await setUp([]), gm = await t.token("email|gm", "loren@example.test");
  const call = (path: string, json?: unknown, method = json === undefined ? "GET" : "POST") => t.call(path, gm, method === "GET" ? {} : { method, json });
  const ok = async (path: string, json?: unknown, method?: string) => { const r = await call(path, json, method); assert.ok(r.status < 300, `${path}: ${JSON.stringify(r.body)}`); return r.body; };
  await ok(`/admin/users/${(await ok("/me")).id}/roles/designer`, undefined, "PUT");
  let sys = await ok("/systems", { name: "From nothing" });
  const put = (diagram: unknown) => call(`/systems/${sys.id}/diagram`, { diagram, revision: sys.revision }, "PUT");
  return { t, call, ok, get sys() { return sys; }, set sys(s) { sys = s; }, put,
    draw: async (diagram: unknown) => { const r = await put(diagram); assert.equal(r.status, 200, JSON.stringify(r.body)); return (sys = r.body); },
    refused: async (diagram: unknown) => JSON.stringify((await put(diagram)).body),
    stored: async () => (await t.repos.systems.byId((await ok("/me")).id as never, sys.id))!.bundle as any };
}
const justWentDown = { name: "Just went down", examples: [], inputs: [{ id: "creature", name: "creature", type: "c1" }, { id: "before", name: "before", type: "int" }],
  graph: { nodes: [{ id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }, { id: "health", kind: "read", path: ["health"], x: 200, y: 0, in: [{ from: "inputs", port: "creature" }] },
    { id: "now", kind: "compare", op: "<=", x: 300, y: 0, in: [{ from: "health" }, { value: 0 }] }, { id: "was", kind: "compare", op: ">", x: 300, y: 200, in: [{ from: "inputs", port: "before" }, { value: 0 }] },
    { id: "both", kind: "all", x: 600, y: 0, in: [{ from: "now" }, { from: "was" }] }, { id: "result", kind: "result", x: 900, y: 0, in: [{ from: "both" }] }] } };

const APPS = ["User", "System", "World", "Campaign", "Run", "Location", "Level", "Light", "Light Effect", "Flicker", "Color Change", "Toggle", "Range Change", "Falloff Change", "Map Structure", "Door", "Window", "Wall", "Level Transition", "Hazard", "Trigger", "Terrain", "Creature", "Character", "Token", "Placement", "Item", "Loot", "Discovery", "Disclosed Description", "Grant", "Knowledge", "Objective", "Modifier", "Effect", "Audio Effect", "Visual Effect", "Effect Layer", "Cue"];
const BUILT = ["app-mapStructure Map Structure: blocks", "app-door Door: line openable open locked", "app-window Window: line openable open locked", "app-wall Wall: line", "app-levelTransition Level Transition: line from to bidirectional", "app-hazard Hazard: name area triggers effects harmfulEffects", "app-trigger Trigger: name area", "app-terrain Terrain: name area blocks", "app-creature Creature: name token", "app-character Character: controlledBy", "app-token Token: position art", "app-placement Placement: thing position", "app-item Item: name description discoveries", "app-loot Loot: value type description", "app-discovery Discovery: name description grants trigger revealedWhen revealedTo cues", "app-disclosedDescription Disclosed Description: public private revealed", "app-grant Grant: granted recipient target", "app-knowledge Knowledge: title veracity description", "app-objective Objective: title description", "app-modifier Modifier: value type", "app-effect Effect: name type blockedBy blocks", "app-audioEffect Audio Effect: media loops volume fallOff", "app-visualEffect Visual Effect: intensity fallOff layers", "app-effectLayer Effect Layer: shape colors amount life sizeAtStart sizeAtEnd opacityAtStart opacityAtEnd speed direction spread drag spin variation glows startsInTheMiddle", "app-cue Cue: trigger effect"];
const LIGHTS = ["app-light Light: name on area color fallOff effects", "app-lightEffect Light Effect: speed steady", "app-flicker Flicker: strength", "app-colorChange Color Change: colors duration", "app-toggle Toggle: duration", "app-rangeChange Range Change: strength", "app-falloffChange Falloff Change: strength"];
test("a new system has Platform, User, System, World, Campaign, Run, Location, Level and its lights in it, connected, and nothing else; one drawn under those names is that one", async () => {
  const s = await start();
  try {
    const built = ["User: ", "System: ", "World: system characters creatures items effects", "Campaign: world startingLevel startingArea characters", "Run: campaign", "Location: levels", "Level: picture scale backgroundColor illuminationLevel lights structures hazards terrain creatures placements", "Light: name on area color fallOff effects", "Light Effect: speed steady", "Flicker: strength", "Color Change: colors duration", "Toggle: duration", "Range Change: strength", "Falloff Change: strength", ...BUILT.map((x) => x.replace(/^\S+ /, ""))].sort();
    const empty = (v: any) => assert.deepEqual([v.kinds.map((k: any) => `${k.name}: ${k.fields.map((f: any) => f.name).join(" ")}`).sort(), v.attributes, v.enums.map((e: any) => `${e.name}: ${e.values.map((x: any) => x.value).join(" ")}`), v.conditions, v.filters, v.formulas, v.rules, v.written], [built, [], ["Blocking Type: movement vision hearing smell light", "Controller: game master player", "Loot Type: copper silver gold", "Recipient: default discoverer everyone revealed to party", "Veracity Type: truth belief rumor falsehood", "Modifier Type: ", "Item Use: taken used", "Audience: discoverer visible range party anyone", "Effect Type: visual audio", "Layer Shape: dot soft dot streak shard ring zigzag"], [], [], [], [], []]);
    empty(s.sys);
    assert.deepEqual(s.sys.vocabulary.types.map((x: any) => x.canvas), ["Number", "Text", "Boolean", "Dice formula", "Position", "Area", "Line", ...APPS, "Blocking Type", "Controller", "Loot Type", "Recipient", "Veracity Type", "Modifier Type", "Item Use", "Audience", "Effect Type", "Layer Shape", "Number[]", "Text[]", "Boolean[]", "Dice formula[]", "Position[]", "Area[]", "Line[]", "Blocking Type[]", "Controller[]", "Loot Type[]", "Recipient[]", "Veracity Type[]", "Modifier Type[]", "Item Use[]", "Audience[]", "Effect Type[]", "Layer Shape[]", ...APPS.map((x) => x + "[]")], "plain types and those");
    const b = await s.stored();
    assert.deepEqual([Object.keys(b.lists), b.formulas, Object.keys(b.events), b.rules, b.specs, b.dice], [["blockingType", "controller", "lootType", "recipient", "veracityType", "modifierType", "itemUse", "audience", "effectType", "layerShape"], {}, ["app-run-characterJoined", "app-run-stateChanged", "platform-worldReady"], [], [], undefined]);
    // Player isn't one of the app's, so it's an ordinary entity.
    await s.draw(doc([creature([], "Player"), { ...creature([], "World"), id: "c2" }]));
    const names = (v: any) => v.kinds.map((k: any) => `${k.id} ${k.name}: ${k.fields.map((f: any) => f.name).join(" ")}`);
    assert.deepEqual(names(await s.ok(`/systems/${s.sys.id}`)), ["app-user User: ", "app-system System: ", "app-campaign Campaign: world startingLevel startingArea characters", "app-run Run: campaign", "app-location Location: levels", "app-level Level: picture scale backgroundColor illuminationLevel lights structures hazards terrain creatures placements", ...LIGHTS, ...BUILT, "c1 Player: ", "c2 World: system characters creatures items effects"]);
    assert.deepEqual(s.sys.diagram.cards.map((c: any) => [c.name, c.app]), [["Player", undefined], ["World", "world"], ["User", "user"], ["System", "system"], ["Campaign", "campaign"], ["Run", "run"], ["Location", "location"], ["Level", "level"], ["Light", "light"], ["Light Effect", "lightEffect"], ["Flicker", "flicker"], ["Color Change", "colorChange"], ["Toggle", "toggle"], ["Range Change", "rangeChange"], ["Falloff Change", "falloffChange"], ["Blocking Type", "blockingType"], ["Map Structure", "mapStructure"], ["Door", "door"], ["Window", "window"], ["Wall", "wall"], ["Level Transition", "levelTransition"], ["Hazard", "hazard"], ["Trigger", "trigger"], ["Terrain", "terrain"], ["Creature", "creature"], ["Character", "character"], ["Token", "token"], ["Controller", "controller"], ["Placement", "placement"], ["Item", "item"], ["Loot", "loot"], ["Discovery", "discovery"], ["Disclosed Description", "disclosedDescription"], ["Loot Type", "lootType"], ["Grant", "grant"], ["Knowledge", "knowledge"], ["Objective", "objective"], ["Modifier", "modifier"], ["Recipient", "recipient"], ["Veracity Type", "veracityType"], ["Modifier Type", "modifierType"], ["Item Use", "itemUse"], ["Audience", "audience"], ["Effect", "effect"], ["Audio Effect", "audioEffect"], ["Visual Effect", "visualEffect"], ["Effect Layer", "effectLayer"], ["Effect Type", "effectType"], ["Layer Shape", "layerShape"], ["Cue", "cue"], ["Platform", "platform"]]);
    empty(await s.draw(doc([])));
    empty(await s.ok(`/systems/${s.sys.id}`));
  } finally { await s.t.app.close(); }
});

test("a drawing that can't be saved says why, in words", async () => {
  const s = await start();
  try {
    const name = port("n1", "Fields", "name", "Text", { fieldType: { kind: "primitive", name: "Text" } });
    const r = await s.put(doc([creature([name], "User"), { ...creature([{ ...name, id: "n2" }], "Gamemaster"), id: "c2", kindOf: "c1" }]));
    assert.deepEqual([r.status, r.body.message], [400, "Gamemaster already has name, from User. Give its own another name."]);
    // One of the wrong shape altogether has no words of ours.
    assert.equal((await s.put({ version: 1, cards: "none", wires: [] })).body.message, "That doesn't match what this call takes.");
  } finally { await s.t.app.close(); }
});

test("what's drawn is the system's: a condition reads it, a rule runs on it, and what's in use can't be removed", async () => {
  const s = await start();
  try {
    await s.draw(doc([creature([health, changed, down])]));
    assert.deepEqual(s.sys.kinds.filter((k: any) => k.id === "c1").map((k: any) => [k.name, k.fields.map((f: any) => f.name + ":" + f.type), k.events.map((e: any) => e.phrase)]), [["Creature", ["health:int", "name:text", "token:app-token"], ["Health changed", "Went down"]]]);
    s.sys = await s.ok(`/systems/${s.sys.id}/conditions`, { revision: s.sys.revision, condition: justWentDown });
    const all = (rows = [health, changed, down, handles], name = "Creature") => doc([creature(rows, name), ...steps(s.sys.conditions[0].id, name)], wires);
    await s.draw(all());
    assert.deepEqual((await s.ok(`/systems/${s.sys.id}`)).drawn, [{ card: "when", problem: null }]);

    const play = async (health: number, before: number) => loadSystem(await s.stored(), {} as never).handle({ type: "e1", creature: { name: "Ben", health }, healthBefore: before }).events.map((e: any) => e.type);
    assert.deepEqual([await play(0, 5), await play(2, 5), await play(0, 0)], [["e1", "e2"], ["e1"], ["e1"]]);

    assert.match(await s.refused(all([changed, down, handles])), /Creature's health is used by Just went down, so it can't be removed/);
    assert.match(await s.refused(all([health, changed, handles])), /“Went down” is used by a Publish event step, so it can't be removed/);
    assert.match(await s.refused(doc([])), /Creature is used by Just went down, so it can't be removed/);

    // New names: nothing that uses them notices.
    const renamed = (r: any) => ({ ...r, type: r.type.replace("Creature", "Being") });
    await s.draw(all([{ ...health, name: "Hit points" }, { ...renamed(changed), name: "Hurt" }, renamed(down), handles], "Being"));
    assert.deepEqual([s.sys.drawn[0].problem, ...s.sys.kinds.filter((k: any) => k.id === "c1").flatMap((k: any) => [k.name, k.events[0].phrase])], [null, "Being", "Hurt"]);
    assert.deepEqual(s.sys.vocabulary.paths.c1.map((p: any) => p.label), ["hit points"]);
    assert.deepEqual(await play(0, 5), ["e1", "e2"]);
  } finally { await s.t.app.close(); }
});

test("a world on a system with no health roll doesn't offer one, and says so if asked", async () => {
  const s = await start();
  try {
    const w = `/worlds/${(await s.ok("/worlds", { name: "W", systemId: s.sys.id })).id}`;
    await s.ok(`${w}/home`); await s.ok(`${w}/home/lists`);
    const p = await s.ok(`${w}/creatures`, { fields: { ...NEW_CREATURE, name: "Person", type: "humanoid", health: "5d1" } });
    await s.ok(`${w}/versions`, {});
    const c = `${w}/campaigns/${(await s.ok(`${w}/campaigns`, { name: "C" })).id}`;
    const ben = await s.ok(`${c}/characters`, { fields: { name: "Ben", creature: p.id, rank: null, own: {} } });
    await s.ok(`${c}/versions`, {});
    const r = `${c}/runs/${(await s.ok(`${c}/runs`, { name: "R" })).id}`;
    assert.equal((await s.ok(`${r}/roster`)).rollsHealth, false);
    const asked = await s.call(`${r}/characters/${ben.id}/health/roll`, {});
    assert.deepEqual([asked.status, asked.body.reason], [422, "no-health-roll"]);
  } finally { await s.t.app.close(); }
});

test("the app's four from before are these now, with what was drawn on them, and none of them stays off", async () => {
  const s = await start();
  try {
    const old = [["world", "World"], ["campaign", "Campaign"], ["instance", "Campaign Instance"], ["player", "Player"]].map(([app, name]) => ({ id: "app-" + app, name, app, kind: "entity", ...at,
      rows: app === "world" ? [port("o", "Fields", "owner", "Player", { app: true, fieldType: { kind: "entity", id: "app-player" } }), port("m", "Fields", "mood", "Number", { fieldType: { kind: "primitive", name: "Number" } })] : [] }));
    await s.draw(doc(old));
    const now = async () => (await s.ok(`/systems/${s.sys.id}`)).diagram.cards.filter((c: any) => c.kind === "entity").map((c: any) => `${c.id} ${c.app}: ${c.rows.filter((r: any) => r.group === "Fields").map((r: any) => r.name).join(" ")}`).slice(0, -1);
    assert.deepEqual(await now(), ["app-world world: system owner mood characters creatures items effects", "app-campaign campaign: world starting level starting area characters", "app-instance run: campaign", "app-player user: ", "app-system system: ", "app-location location: levels", "app-level level: picture scale backgroundColor illuminationLevel lights structures hazards terrain creatures placements", "app-light light: name on area color fallOff effects", "app-lightEffect lightEffect: speed steady", "app-flicker flicker: strength", "app-colorChange colorChange: colors duration", "app-toggle toggle: duration", "app-rangeChange rangeChange: strength", "app-falloffChange falloffChange: strength", "app-mapStructure mapStructure: blocks", "app-door door: line openable open locked", "app-window window: line openable open locked", "app-wall wall: line", "app-levelTransition levelTransition: line from to bidirectional", "app-hazard hazard: name area triggers effects harmfulEffects", "app-trigger trigger: name area", "app-terrain terrain: name area blocks", "app-creature creature: name token", "app-character character: controlledBy", "app-token token: position art", "app-placement placement: thing position", "app-item item: name description discoveries", "app-loot loot: value type description", "app-discovery discovery: name description grants trigger revealed when revealed to cues", "app-disclosedDescription disclosedDescription: public private revealed", "app-grant grant: granted recipient target", "app-knowledge knowledge: title veracity description", "app-objective objective: title description", "app-modifier modifier: value type", "app-effect effect: name type blockedBy blocks", "app-audioEffect audioEffect: media loops volume fallOff", "app-visualEffect visualEffect: intensity fallOff layers", "app-effectLayer effectLayer: shape colors amount life sizeAtStart sizeAtEnd opacityAtStart opacityAtEnd speed direction spread drag spin variation glows startsInTheMiddle", "app-cue cue: trigger effect"]);
    await s.draw(doc([]));
    assert.deepEqual(await now(), ["app-user user: ", "app-system system: ", "app-world world: system characters creatures items effects", "app-campaign campaign: world starting level starting area characters", "app-run run: campaign", "app-location location: levels", "app-level level: picture scale backgroundColor illuminationLevel lights structures hazards terrain creatures placements", "app-light light: name on area color fallOff effects", "app-lightEffect lightEffect: speed steady", "app-flicker flicker: strength", "app-colorChange colorChange: colors duration", "app-toggle toggle: duration", "app-rangeChange rangeChange: strength", "app-falloffChange falloffChange: strength", "app-mapStructure mapStructure: blocks", "app-door door: line openable open locked", "app-window window: line openable open locked", "app-wall wall: line", "app-levelTransition levelTransition: line from to bidirectional", "app-hazard hazard: name area triggers effects harmfulEffects", "app-trigger trigger: name area", "app-terrain terrain: name area blocks", "app-creature creature: name token", "app-character character: controlledBy", "app-token token: position art", "app-placement placement: thing position", "app-item item: name description discoveries", "app-loot loot: value type description", "app-discovery discovery: name description grants trigger revealed when revealed to cues", "app-disclosedDescription disclosedDescription: public private revealed", "app-grant grant: granted recipient target", "app-knowledge knowledge: title veracity description", "app-objective objective: title description", "app-modifier modifier: value type", "app-effect effect: name type blockedBy blocks", "app-audioEffect audioEffect: media loops volume fallOff", "app-visualEffect visualEffect: intensity fallOff layers", "app-effectLayer effectLayer: shape colors amount life sizeAtStart sizeAtEnd opacityAtStart opacityAtEnd speed direction spread drag spin variation glows startsInTheMiddle", "app-cue cue: trigger effect"]);
  } finally { await s.t.app.close(); }
});
