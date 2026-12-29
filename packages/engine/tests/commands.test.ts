/** Commands, what they create, and events that say when they're handled, on two systems that have nothing in common. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fold, scratchBundle } from "../src/system/designer.ts";
import { withDiagram } from "../src/system/enums.ts";
import { EVENT_LIMIT, loadSystem, TooDeep, type Bundle } from "../src/system/interpreter.ts";
import { drawnRules } from "../src/system/rule-graph.ts";

type Row = { id: string; group: string; name: string; type: string; [k: string]: unknown };
const row = (id: string, group: string, name: string, type = "", more = {}): Row => ({ id, group, name, type, ...more });
const at = { position: { x: 0, y: 0 } };
const num = (id: string, name: string) => row(id, "Fields", name, "Number", { fieldType: { kind: "primitive", name: "Number" } });
const text = (id: string, name: string) => row(id, "Fields", name, "Text", { fieldType: { kind: "primitive", name: "Text" } });
const one = (id: string, name: string, of: string, words: string) => row(id, "Fields", name, words, { fieldType: { kind: "entity", id: of } });
const many = (id: string, name: string, of: string, words: string) => row(id, "Fields", name, "List of " + words, { fieldType: { kind: "list", of: { kind: "entity", id: of } } });
const entity = (id: string, name: string, rows: Row[], more = {}) => ({ id, name, kind: "entity", ...at, rows, ...more });
const step = (id: string, operation: string, ins: string, outs: string, more: object = {}) => ({ id, name: operation, kind: "step", operation, ...at, ...more,
  rows: [...ins.split(",").filter(Boolean).map((p) => ["Inputs", p]), ...outs.split(",").filter(Boolean).map((p) => ["Outputs", p])].map(([g, p]) => { const [n, t, ref] = p!.split(":"); return row(`${id}.${g![0]}.${n}`, g!, n!, t!, ref ? { ref } : {}); }) });
/** "a.x > b.y": from that output to that input. */
const wires = (...all: string[]) => all.map((w, i) => { const [a, b] = w.split(" > ").map((s) => { const n = s.indexOf("."); return [s.slice(0, n), s.slice(n + 1)]; }); return { id: "w" + i, source: a![0]!, sourceHandle: `${a![0]}.O.${a![1]}`, target: b![0]!, targetHandle: `${b![0]}.I.${b![1]}` }; });
const starts = (id: string, rule: string, self: string, carried = "") => step(id, "Implementation", "command:Command,available when:Boolean", `player:Player,self:${self},${carried && carried + ","}triggered:Signal`, { rule });
const hears = (id: string, rule: string, from: string, self: string, carried: string) => step(id, "Handler", "event:Event", `publisher:${from},self:${self},${carried},triggered:Signal`, { rule });
const read = (id: string, of: string, field: string, type: string) => ({ ...step(id, "Read property", `object:${of}`, `value:${type}`), rows: [row(`${id}.I.object`, "Inputs", "object", of), row(`${id}.O.value`, "Outputs", "value", type, { property: { root: "r", owner: "o", field } })] });
const publish = (id: string, entity: string, event: string, carried: string) => step(id, "Publish event", `when:Signal,if:Boolean,${carried}`, "published:Signal,when handled:Signal", { publish: { entity, event } });
const change = (id: string, owner: string, of: string, field: string, type: string, way: string, held = true) => step(id, "Change value", `target:Any,when:Signal,if:Boolean,value:${of}`, "changed:Signal", { action: "write", mutation: held ? { owner, field, type, held: true, way } : { owner, field, type, way, value: 0 } });

/** The people the app fills in, as the systems from before have them. */
const PLAYER = entity("app-player", "Player", [{ ...text("app-player-name", "name"), app: true }], { app: "player" });
const PEOPLE = [{ ...one("app-instance-gm", "gm", "app-player", "Player"), app: true }, { ...many("app-instance-players", "players", "app-player", "Player"), app: true }];
function system(entities: object[], steps: object[], ...w: string[]) {
  const made = withDiagram({ ...scratchBundle("s1", "Test", { functions: {} } as never, "imperial"), diagram: { version: 1, cards: [], wires: [] } } as Bundle, { version: 1, cards: [...entities, PLAYER, ...steps], wires: wires(...w) } as never);
  assert.ok(made.ok, JSON.stringify(made));
  return made.bundle;
}
const problems = (b: Bundle) => drawnRules(b).flatMap((r) => ("problem" in r ? [r.problem.words] : []));
const load = (b: Bundle) => loadSystem(b, { modifiers: () => [], worn: () => [], sees: () => true }, { fold: fold as never });

/** A workshop: a job is started on the campaign instance, by its GM, with a list of stages made for it. */
const WORKSHOP = () => [
  entity("app-instance", "Campaign Instance", [...PEOPLE, many("i.jobs", "jobs", "job", "Job"), one("i.now", "current", "job", "Job"), row("start", "Commands", "Start job", "title:Text")], { app: "instance" }),
  entity("job", "Job", [text("j.title", "title"), num("j.done", "done"), row("job.started", "Publishes", "job.started", "job:Job"), row("job.over", "Publishes", "job.over", "job:Job")]),
  entity("shop", "Shop", [row("h1", "Handles", "Note it", "", { ref: "job", event: "job.started" })]),
];
const START = [starts("go", "start", "Campaign Instance", "title:Text"), read("gm", "Campaign Instance", "app-instance-gm", "Player"), step("eq", "Equal to", "first:Any,second:Any", "result:Boolean,first:Any,second:Any"),
  step("new", "Create", "title:Text:j.title", "created:Job", { isa: "job" }), change("add", "app-instance", "Job", "i.jobs", "List of Job", "gain"), change("now", "app-instance", "Job", "i.now", "Job", "becomes"), publish("say", "job", "job.started", "job:Job"), publish("end", "job", "job.over", "job:Job")];
const WIRED = ["go.self > gm.object", "gm.value > eq.first", "go.player > eq.second", "eq.result > go.available when", "go.title > new.title",
  "go.triggered > add.when", "go.self > add.target", "new.created > add.value", "add.changed > now.when", "go.self > now.target", "new.created > now.value", "now.changed > say.when", "new.created > say.job",
  "say.when handled > end.when", "new.created > end.job"];
const table = () => { const gm = { $is: "app-player", $id: "g", name: "Gia" }, pat = { $is: "app-player", $id: "p", name: "Pat" }; return { gm, pat, run: { $is: "app-instance", $id: "i", gm, players: [pat] } as Record<string, any> }; };

test("a command makes something and keeps it: the list and the field hold the same thing, and only the GM can", () => {
  const b = system(WORKSHOP(), START, ...WIRED), sys = load(b), t = table();
  assert.deepEqual(problems(b), []);
  assert.deepEqual([sys.available("start", t.run, t.gm), sys.available("start", t.run, t.pat)], [true, false]);
  const no = sys.handle({ type: "start", self_: t.run, player_: t.pat, title: "Boat" });
  assert.deepEqual([no.rejected?.say, t.run.jobs], ["Start job can't be given now, or not by you.", undefined]);
  const run = sys.handle({ type: "start", self_: t.run, player_: t.gm, title: "Boat" });
  assert.equal(run.rejected, null);
  assert.deepEqual(run.events.map((e) => e.type), ["start", "ValueChanged", "ValueChanged", "job.started", "job.over"]);
  assert.equal(t.run.jobs.length, 1);
  assert.equal(t.run.jobs[0], t.run.current, "the thing itself, not a copy");
  assert.deepEqual([t.run.current.$is, t.run.current.title, typeof t.run.current.$id], ["job", "Boat", "string"]);
  sys.handle({ type: "start", self_: t.run, player_: t.gm, title: "Cart" });
  assert.deepEqual([t.run.jobs.map((j: any) => j.title), t.run.current.title], [["Boat", "Cart"], "Cart"]);
});

test("one rule goes through the stages of a job it's handed, and what comes after waits until each is finished", () => {
  const b = system([
    entity("job", "Job", [many("j.stages", "stages", "stage", "Stage"), num("j.done", "done"), row("job.go", "Publishes", "job.go", "job:Job"), row("job.over", "Publishes", "job.over", "job:Job"), row("run", "Commands", "Run"), row("h1", "Handles", "Work", "", { ref: "job", event: "job.go" })]),
    entity("stage", "Stage", [num("s.done", "done"), row("stage.done", "Publishes", "stage.done", "stage:Stage, job:Job"), row("h2", "Handles", "Finish", "", { ref: "stage", event: "stage.done" })]),
  ], [
    starts("go", "run", "Job"), publish("start", "job", "job.go", "job:Job"), publish("over", "job", "job.over", "job:Job"),
    hears("each", "h1", "Job", "Job", "job:Job"), read("st", "Job", "j.stages", "Stage[]"), step("for", "For each", "collection:Any[]", "current:Stage,done:Signal", { each: true }), publish("one", "stage", "stage.done", "stage:Stage,job:Job"),
    hears("fin", "h2", "Stage", "Stage", "stage:Stage,job:Job"), step("c1", "Constant", "", "value:Number", { number: 1 }), change("inc", "job", "Number", "j.done", "Number", "gain", false),
  ], "go.triggered > start.when", "go.self > start.job", "start.when handled > over.when", "go.self > over.job",
    "each.job > st.object", "st.value > for.collection", "each.triggered > one.when", "for.current > one.stage", "each.job > one.job",
    "fin.triggered > inc.when", "fin.job > inc.target", "c1.value > inc.value");
  assert.deepEqual(problems(b), []);
  const job: Record<string, any> = { $is: "job", $id: "j", done: 0, stages: [1, 2, 3].map((n) => ({ $is: "stage", $id: "s" + n })) };
  const run = load(b).handle({ type: "run", self_: job, player_: null });
  assert.equal(run.rejected, null);
  assert.deepEqual([job.done, run.events.at(-1)!.type, run.events.filter((e) => e.type === "stage.done").length], [3, "job.over", 3]);
});

test("a refusal says why; a command given from a rule is refused with it, and anyone can be told no by what's carried", () => {
  const b = system([entity("door", "Door", [row("open", "Commands", "Open", "code:Number"), row("knock", "Commands", "Knock")])], [
    starts("go", "open", "Door", "code:Number"), step("k", "Constant", "", "value:Number", { number: 7 }), step("ne", "Not equal to", "first:Any,second:Any", "result:Boolean,first:Any,second:Any"), step("no", "Refuse", "when:Signal,if:Boolean", "", { said: "It isn't {code}." }),
    starts("kn", "knock", "Door"), step("nine", "Constant", "", "value:Number", { number: 9 }), step("give", "Give command", "when:Signal,if:Boolean,to:Door,code:Number", "done:Signal", { command: { entity: "door", command: "open" } }),
  ], "go.triggered > no.when", "go.code > ne.first", "k.value > ne.second", "ne.result > no.if", "kn.triggered > give.when", "kn.self > give.to", "nine.value > give.code");
  assert.deepEqual(problems(b), []);
  const sys = load(b), door = { $is: "door", $id: "d" }, say = (type: string, more = {}) => sys.handle({ type, self_: door, player_: null, ...more }).rejected?.say ?? null;
  assert.deepEqual([say("open", { code: 7 }), say("open", { code: 3 }), say("knock")], [null, "It isn't {code}.", "It isn't {code}."]);
});

test("what waits for a roll waits for the whole of what an event led to", () => {
  const b = system([entity("game", "Game", [row("play", "Commands", "Play"), row("ask", "Publishes", "ask", "game:Game"), row("over", "Publishes", "over", "game:Game"), num("g.n", "n"), row("h", "Handles", "Roll", "", { ref: "game", event: "ask" })])], [
    starts("go", "play", "Game"), publish("p", "game", "ask", "game:Game"), publish("o", "game", "over", "game:Game"), hears("r", "h", "Game", "Game", "game:Game"),
    step("d", "Constant", "", "value:Dice formula", { dice: "1d6" }), step("rr", "Request Roll", "when:Signal,if:Boolean,who:Any,roll:Dice formula", "rolled:Signal,total:Number"), change("set", "game", "Number", "g.n", "Number", "becomes", false),
  ], "go.triggered > p.when", "go.self > p.game", "p.when handled > o.when", "go.self > o.game", "r.triggered > rr.when", "d.value > rr.roll", "rr.rolled > set.when", "r.game > set.target", "rr.total > set.value");
  assert.deepEqual(problems(b), []);
  const sys = load(b), game: Record<string, any> = { $is: "game", $id: "g" }, go = { type: "play", self_: game, player_: null }, first = sys.handle(go);
  assert.deepEqual([first.awaits?.length, first.events.some((e) => e.type === "over")], [1, false]);
  const run = sys.handle(go, { [first.awaits![0]!.key]: { formula: "1d6", total: 4, terms: [] } as never });
  assert.deepEqual([run.awaits, game.n, run.events.at(-1)!.type], [undefined, 4, "over"]);
});

test("a chain far longer than it could be before ends as drawn; one without an end is stopped, and says where", () => {
  const b = system([entity("clock", "Clock", [row("run", "Commands", "Run"), num("c.left", "left"), row("tick", "Publishes", "tick", "clock:Clock"), row("h", "Handles", "Next", "", { ref: "clock", event: "tick" })])], [
    starts("go", "run", "Clock"), publish("p", "clock", "tick", "clock:Clock"), hears("n", "h", "Clock", "Clock", "clock:Clock"), read("l", "Clock", "c.left", "Number"), step("z", "Constant", "", "value:Number", { number: 0 }), step("gt", "Greater than", "first:Number,second:Number", "result:Boolean,first:Number,second:Number"),
    step("c1", "Constant", "", "value:Number", { number: 1 }), change("dec", "clock", "Number", "c.left", "Number", "lose", false), publish("again", "clock", "tick", "clock:Clock"),
  ], "go.triggered > p.when", "go.self > p.clock", "n.clock > l.object", "l.value > gt.first", "z.value > gt.second", "n.triggered > dec.when", "n.clock > dec.target", "gt.result > dec.if", "c1.value > dec.value", "dec.changed > again.when", "n.clock > again.clock");
  assert.deepEqual(problems(b), []);
  const sys = load(b), clock: Record<string, any> = { $is: "clock", $id: "c", left: 2000 };
  assert.equal(sys.handle({ type: "run", self_: clock, player_: null }).events.filter((e) => e.type === "tick").length, 2001);
  assert.equal(clock.left, 0);
  clock.left = 1e9;
  const from = performance.now();
  assert.throws(() => sys.handle({ type: "run", self_: clock, player_: null }), (e) => e instanceof TooDeep && /^“Run” led to more than 5,000 events.*tick → ValueChanged → tick/.test(e.message));
  assert.ok(performance.now() - from < 3000 && EVENT_LIMIT === 5000);
});

/** A counter: "under three, again" and "is three, over", each its own check. `inside`: the first branch adds one itself; otherwise the next rule does. */
const counter = (inside: boolean, last: boolean) => system([entity("game", "Game", [num("g.n", "n"), row("play", "Commands", "Play"), row("go", "Publishes", "go", "game:Game"), row("turn", "Publishes", "turn", "game:Game"), row("over", "Publishes", "over", "game:Game"), row("h1", "Handles", "Turn", "", { ref: "game", event: "turn" }), row("h2", "Handles", "Go", "", { ref: "game", event: "go" })])], [
  starts("s", "play", "Game"), publish("p", "game", "turn", "game:Game"),
  hears("t", "h1", "Game", "Game", "game:Game"), read("n", "Game", "g.n", "Number"), step("k", "Constant", "", "value:Number", { number: 3 }), step("lt", "Less than", "first:Number,second:Number", "result:Boolean,first:Number,second:Number"), step("eq", "Equal to", "first:Any,second:Any", "result:Boolean,first:Any,second:Any"),
  ...(inside ? [step("c1", "Constant", "", "value:Number", { number: 1 }), change("inc", "game", "Number", "g.n", "Number", "gain", false), publish("again", "game", "turn", "game:Game")] : [publish("again", "game", "go", "game:Game")]), publish("end", "game", "over", "game:Game"),
  ...(inside ? [] : [hears("g", "h2", "Game", "Game", "game:Game"), step("c1", "Constant", "", "value:Number", { number: 1 }), change("inc", "game", "Number", "g.n", "Number", "gain", false), publish("next", "game", "turn", "game:Game")]),
], "s.triggered > p.when", "s.self > p.game", "t.game > n.object", "n.value > lt.first", "k.value > lt.second", "n.value > eq.first", "k.value > eq.second", "lt.result > " + (inside ? "inc" : "again") + ".if", "eq.result > end.if", ...(last ? [] : ["t.triggered > end.when"]), "t.game > end.game", "c1.value > inc.value", "t.game > again.game",
  ...(inside ? ["t.triggered > inc.when", "t.game > inc.target", "inc.changed > again.when"] : ["t.triggered > again.when", "g.triggered > inc.when", "g.game > inc.target", "inc.changed > next.when", "g.game > next.game"]), ...(last ? ["t.triggered > end.when"] : []));
const overs = (inside: boolean, last: boolean) => { const b = counter(inside, last), game = { $is: "game", $id: "g", n: 0 }; assert.deepEqual(problems(b), []); return load(b).handle({ type: "play", self_: game, player_: null }, {}, { hears: "carried" }).events.filter((e) => e.type === "over").length; };
test("two checks from one event both see it as it was when the rule that adds one is another", () => assert.deepEqual([overs(false, false), overs(false, true)], [1, 1]));
test("and when the first branch adds one itself", () => assert.deepEqual([overs(true, false), overs(true, true)], [1, 1]));

test("three branches from one event: only the one that was so when it came, in any order; and what follows a change sees it", () => {
  // n under two: add one, then say so when it's now two. n is two: add one. n over two: over.
  const model = [entity("game", "Game", [num("g.n", "n"), row("go", "Commands", "Go"), row("two", "Publishes", "two", "game:Game"), row("over", "Publishes", "over", "game:Game")])];
  const calc = (id: string, op: string, n: number) => [step(id + "k", "Constant", "", "value:Number", { number: n }), step(id, op, "first:Any,second:Any", "result:Boolean,first:Any,second:Any")];
  const parts = [starts("s", "go", "Game"), read("n", "Game", "g.n", "Number"), ...calc("lt", "Less than", 2), ...calc("eq", "Equal to", 2), ...calc("gt", "Greater than", 2), step("one", "Constant", "", "value:Number", { number: 1 }), change("a", "game", "Number", "g.n", "Number", "gain", false), change("b", "game", "Number", "g.n", "Number", "gain", false), publish("c", "game", "over", "game:Game"),
    read("m", "Game", "g.n", "Number"), ...calc("now", "Equal to", 2), publish("d", "game", "two", "game:Game")];
  const wired = ["s.self > n.object", ...["lt", "eq", "gt"].flatMap((k) => [`n.value > ${k}.first`, `${k}k.value > ${k}.second`]), "lt.result > a.if", "eq.result > b.if", "gt.result > c.if", "s.self > a.target", "s.self > b.target", "s.self > c.game", "one.value > a.value", "one.value > b.value", "s.self > m.object", "m.value > now.first", "nowk.value > now.second", "a.changed > d.when", "now.result > d.if", "s.self > d.game"];
  for (const order of [["a", "b", "c"], ["a", "c", "b"], ["b", "a", "c"], ["b", "c", "a"], ["c", "a", "b"], ["c", "b", "a"]]) {
    const b = system(model, parts, ...wired, ...order.map((k) => `s.triggered > ${k}.when`)), game = { $is: "game", $id: "g", n: 1 };
    assert.deepEqual(problems(b), []);
    const sys = load(b), go = () => sys.handle({ type: "go", self_: game, player_: null }, {}, { hears: "carried" }).events.slice(1).map((e) => (e.type === "ValueChanged" ? game.n : e.type));
    assert.deepEqual([go(), go(), go()], [[3 - 1, "two"], [3], ["over"]], order.join());
  }
});

test("a rule that uses self says so when its event doesn't carry that entity, and still runs; one whose event does says nothing", () => {
  const note = (carries: string) => { const b = system([entity("game", "Game", [row("go", "Publishes", "go", carries), row("h", "Handles", "Hear", "", { ref: "game", event: "go" }), row("over", "Publishes", "over", "game:Game")])], [hears("t", "h", "Game", "Game", carries), publish("p", "game", "over", "game:Game")], "t.triggered > p.when", "t.self > p.game"); return drawnRules(b).map((r) => ("problem" in r ? r.problem.words : r.note)); };
  assert.deepEqual(note("count:Number"), ["go doesn't carry a Game, so self is empty here when a command leads to it, and nothing runs."]);
  assert.deepEqual(note("game:Game"), [undefined]);
});

test("what can't be drawn is a draft that says why", () => {
  const w = WORKSHOP();
  assert.deepEqual(problems(system(w, [starts("go", "start", "Campaign Instance", "title:Text"), step("s", "Constant", "", "value:Text", { said: "x" }), step("eq", "Equal to", "first:Any,second:Any", "result:Boolean,first:Any,second:Any"), step("no", "Refuse", "when:Signal,if:Boolean", "", { said: "No." })],
    "go.title > eq.first", "s.value > eq.second", "eq.result > go.available when", "go.triggered > no.when")), ["available when is asked before anyone chooses title, so it can't use it. Check that in the implementation, and Refuse."]);
  assert.deepEqual(problems(system(w, [starts("go", "start", "Campaign Instance", "title:Text"), change("c", "app-instance", "Player", "app-instance-gm", "Player", "becomes")], "go.triggered > c.when", "go.self > c.target", "go.player > c.value")), ["The app fills in Campaign Instance's gm, so a rule can't change it."]);
  assert.deepEqual(problems(system(w, [starts("go", "start", "Campaign Instance", "title:Text"), step("no", "Refuse", "when:Signal,if:Boolean", "")], "go.triggered > no.when")), ["Say why it's refused."]);
});
