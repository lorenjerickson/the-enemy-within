/** Two throwaway systems with commands, drawn by their parts: an encounter played in rounds, and a workshop. */
import { change, type Drawn, diagram, each, entity, event, field, handler, handles, holds, inp, listOf, number, out, plain, publish as published, read, type Row, step, sum, wired } from "./drawing.ts";

/** A field the app fills in, as the systems from before have them. */
const filled = (id: string, name: string, words: string, fieldType: object): Row => ({ ...field(id, name, words, fieldType), app: true });
const people = [filled("app-instance-gm", "gm", "Player", { kind: "entity", id: "app-player" }), filled("app-instance-players", "players", "List of Player", { kind: "list", of: { kind: "entity", id: "app-player" } })];
const called = filled("app-player-name", "name", "Text", { kind: "primitive", name: "Text" });
const text = (id: string, name: string) => plain(id, name, "Text");
const one = (id: string, name: string, of: string, words: string) => field(id, name, words, { kind: "entity", id: of });
export const command = (id: string, name: string, type = ""): Row => ({ id, group: "Commands", name, type });
/** The start of a command's implementation. */
export const starts = (id: string, rule: string, self: string, carries: [string, string][] = []) =>
  step(id, "Implementation", [inp(id + ".command", "command", "Command"), inp(id + ".available when", "available when", "Boolean"), out(id + ".player", "player", "Player"), out(id + ".self", "self", self), ...carries.map(([n, t]) => out(`${id}.${n}`, n, t)), out(id + ".triggered", "triggered", "Signal")], { rule });
export const create = (id: string, of: string, name: string, fields: [string, string, string][]) => step(id, "Create", [...fields.map(([n, t, ref]) => inp(`${id}.${n}`, n, t, { ref })), out(id + ".created", "created", name)], { isa: of });
export const publish = (...of: Parameters<typeof published>) => { const p = published(...of); return { ...p, rows: [...p.rows, out(p.id + ".when handled", "when handled", "Signal")] }; };
const compare = (id: string, operation: string) => step(id, operation, [inp(id + ".first", "first", "Any"), inp(id + ".second", "second", "Any"), out(id + ".result", "result", "Boolean"), out(id + ".a", "first", "Any"), out(id + ".b", "second", "Any")]);
const get = (id: string, name: string, type: string, of: string, words: string, fld: string) => read(id, words, [name, type, { root: of, owner: of, field: fld }]);
/** Who gives it is the GM of this campaign instance: steps and wires for a command of it. */
const byGm = (id: string): [Drawn[], string[]] => [[get(id + "G", "gm", "Player", "app-instance", "Campaign Instance", "app-instance-gm"), compare(id + "E", "Equal to")],
  [`${id}.self > ${id}G.source`, `${id}G.gm > ${id}E.first`, `${id}.player > ${id}E.second`, `${id}E.result > ${id}.available when`]];
const list = (id: string, owner: string, fld: string, of: string, way: "gain" | "lose") => holds(id, { owner, field: fld, type: "List of " + of, way }, of);
const put = (id: string, owner: string, fld: string, of: string) => holds(id, { owner, field: fld, type: of, way: "becomes" }, of);

export function encounters() {
  const E: [string, string] = ["encounter", "Encounter"], R: [string, string] = ["round", "Round"];
  const model: Drawn[] = [
    entity("app-instance", "Campaign Instance", [...people, listOf("i-creatures", "creatures", "creature", "Creature"), one("i-enc", "current encounter", "encounter", "Encounter"), command("c-add", "Add creature", "called:Text, player:Player"), command("c-start", "Start Encounter", "creatures:Creature[]"), command("c-round", "Start round")], { app: "instance" }),
    entity("app-player", "Player", [called, one("p-creature", "creature", "creature", "Creature")], { app: "player" }),
    entity("creature", "Creature", [text("c-name", "name"), plain("c-init", "initiative"), listOf("c-effects", "effects", "effect", "Active Effect"), command("c-take", "Take an effect", "effect:Text, rounds:Number"), handles("h-init", "Roll initiative", "encounter", "e-started")]),
    entity("effect", "Active Effect", [text("x-name", "name"), plain("x-left", "rounds left"), handles("h-effects", "Effects run down", "round", "r-ending")]),
    entity("encounter", "Encounter", [listOf("e-creatures", "creatures", "creature", "Creature"), one("e-round", "round", "round", "Round"), plain("e-played", "rounds played"), event("e-started", "encounter.started", "encounter:Encounter"), handles("h-ended", "Count rounds", "round", "r-ended")]),
    entity("round", "Round", [plain("r-number", "number"), plain("r-second", "second"), event("r-starting", "round.starting", "round:Round, encounter:Encounter"), event("r-ending", "round.ending", "round:Round, encounter:Encounter"), event("r-ended", "round.ended", "round:Round, encounter:Encounter"),
      handles("h-first", "First tick", "round", "r-starting"), handles("h-next", "Next tick", "tick", "t-ended")]),
    entity("tick", "Tick", [plain("t-second", "second"), event("t-starting", "tick.starting", "tick:Tick, round:Round, encounter:Encounter"), event("t-ending", "tick.ending", "tick:Tick, round:Round, encounter:Encounter"), event("t-ended", "tick.ended", "tick:Tick, round:Round, encounter:Encounter")]),
  ];
  const T: [string, string] = ["tick", "Tick"], gates = ["add", "start", "round_"].map(byGm);
  /** A tick from its start to its end: each waits for all that the one before it led to. */
  const tick = (id: string, from: string): [Drawn[], string[]] => [[create(id, "tick", "Tick", [["second", "Number", "t-second"]]), ...(["starting", "ending", "ended"] as const).map((x) => publish(id + x, "tick", "t-" + x, [T, R, E]))],
    [...["starting", "ending", "ended"].flatMap((x) => [`${id}.created > ${id}${x}.tick`, `${from}.round > ${id}${x}.round`, `${from}.encounter > ${id}${x}.encounter`]), `${id}starting.when handled > ${id}ending.when`, `${id}ending.when handled > ${id}ended.when`]];
  const [first, firstWires] = tick("t1", "first"), [more, moreWires] = tick("tn", "next");
  const steps: Drawn[] = [...gates.flatMap(([s]) => s), ...first, ...more,
    // A creature is made, held by the campaign instance, and is that player's.
    starts("add", "c-add", "Campaign Instance", [["called", "Text"], ["player_", "Player"]].map(([n, t]) => [n === "player_" ? "player" : n!, t!])), create("being", "creature", "Creature", [["name", "Text", "c-name"]]), list("keep", "app-instance", "i-creatures", "Creature", "gain"), put("whose", "app-player", "p-creature", "Creature"),
    starts("start", "c-start", "Campaign Instance", [["creatures", "Creature[]"]]), create("rnd", "round", "Round", [["number", "Number", "r-number"]]), ...["rnd", "sec1", "t1", "inc", "less", "cntI"].map((x) => number("one_" + x, 1)), create("enc", "encounter", "Encounter", [["creatures", "Creature[]", "e-creatures"], ["round", "Round", "e-round"]]), put("now", "app-instance", "i-enc", "Encounter"), publish("begun", "encounter", "e-started", [E]),
    handler("init", "h-init", [E]), get("initC", "creatures", "Creature[]", "encounter", "Encounter", "e-creatures"), each("initE", "Creature"), step("d20", "Constant", [out("d20.value", "value", "Dice formula")], { dice: "1d20" }), step("ask", "Request Roll", [inp("ask.when", "when", "Signal"), inp("ask.if", "if", "Boolean"), inp("ask.who", "who", "Any"), inp("ask.roll", "roll", "Dice formula"), out("ask.rolled", "rolled", "Signal"), out("ask.total", "total", "Number")], { rollLabel: "Initiative" }), change("initS", { owner: "creature", field: "c-init", type: "Number", way: "becomes", value: 0 }),
    // A round: six ticks, each second made by the one before it.
    starts("round_", "c-round", "Campaign Instance"), get("cur", "encounter", "Encounter", "app-instance", "Campaign Instance", "i-enc"), get("curR", "round", "Round", "encounter", "Encounter", "e-round"), change("sec1", { owner: "round", field: "r-second", type: "Number", way: "becomes", value: 0 }), publish("go", "round", "r-starting", [R, E]),
    handler("first", "h-first", [R, E]),
    handler("next", "h-next", [T, R, E]), number("six", 6), get("at", "second", "Number", "round", "Round", "r-second"), step("turn", "If / else", [inp("turn.value", "value", "Any"), inp("turn.case", "case 1", "Any"), out("turn.then", "then 1", "Boolean"), out("turn.else", "else", "Boolean")]), sum("plus", "+"), change("inc", { owner: "round", field: "r-second", type: "Number", way: "gain", value: 0 }), publish("over", "round", "r-ending", [R, E]), publish("done", "round", "r-ended", [R, E]),
    // Every effect of everyone in it has a round less, and one with none left is taken off.
    handler("fx", "h-effects", [R, E]), get("fxC", "creatures", "Creature[]", "encounter", "Encounter", "e-creatures"), each("fxE", "Creature"), get("fxL", "effects", "Active Effect[]", "creature", "Creature", "c-effects"), each("fxF", "Active Effect"), change("less", { owner: "effect", field: "x-left", type: "Number", way: "lose", value: 0 }), get("left", "rounds left", "Number", "effect", "Active Effect", "x-left"), compare("last", "Equal to"), number("zero", 0), list("off", "creature", "c-effects", "Active Effect", "lose"),
    handler("cnt", "h-ended", [R, E]), change("cntI", { owner: "encounter", field: "e-played", type: "Number", way: "gain", value: 0 }), change("cntN", { owner: "round", field: "r-number", type: "Number", way: "gain", value: 0 }),
    starts("take", "c-take", "Creature", [["effect", "Text"], ["rounds", "Number"]]), create("fxN", "effect", "Active Effect", [["name", "Text", "x-name"], ["rounds left", "Number", "x-left"]]), list("on", "creature", "c-effects", "Active Effect", "gain")];
  // Its two "player" outputs: who gives it, and whose the creature is.
  const add = steps.find((s) => s.id === "add")!; add.rows[5] = { ...add.rows[5]!, id: "add.whose" };
  return diagram([...model, ...steps], wired(...gates.flatMap(([, w]) => w), ...firstWires, ...moreWires,
    "add.called > being.name", "add.triggered > keep.when", "add.self > keep.target", "being.created > keep.value", "keep.changed > whose.when", "add.whose > whose.target", "being.created > whose.value",
    "one_rnd.value > rnd.number", "start.creatures > enc.creatures", "rnd.created > enc.round", "start.triggered > now.when", "start.self > now.target", "enc.created > now.value", "now.changed > begun.when", "enc.created > begun.encounter",
    "init.encounter > initC.source", "initC.creatures > initE.collection", "init.triggered > ask.when", "initE.current > ask.who", "d20.value > ask.roll", "ask.rolled > initS.when", "initE.current > initS.target", "ask.total > initS.value",
    "round_.self > cur.source", "cur.encounter > curR.source", "round_.triggered > sec1.when", "curR.round > sec1.target", "one_sec1.value > sec1.value", "sec1.changed > go.when", "curR.round > go.round", "cur.encounter > go.encounter",
    "one_t1.value > t1.second", "first.triggered > t1starting.when",
    "next.round > at.source", "at.second > turn.value", "six.value > turn.case", "next.triggered > inc.when", "turn.else > inc.if", "next.round > inc.target", "one_inc.value > inc.value", "at.second > plus.first", "one_inc.value > plus.second", "plus.value > tn.second", "inc.changed > tnstarting.when",
    "next.triggered > over.when", "turn.then > over.if", "next.round > over.round", "next.encounter > over.encounter", "over.when handled > done.when", "next.round > done.round", "next.encounter > done.encounter",
    "fx.encounter > fxC.source", "fxC.creatures > fxE.collection", "fxE.current > fxL.source", "fxL.effects > fxF.collection", "fx.triggered > less.when", "fxF.current > less.target", "one_less.value > less.value", "fxF.current > left.source", "left.rounds left > last.first", "zero.value > last.second", "less.changed > off.when", "last.result > off.if", "fxE.current > off.target", "fxF.current > off.value",
    "cnt.triggered > cntI.when", "cnt.encounter > cntI.target", "one_cntI.value > cntI.value", "cntI.changed > cntN.when", "cnt.round > cntN.target", "one_cntI.value > cntN.value",
    "take.effect > fxN.name", "take.rounds > fxN.rounds left", "take.triggered > on.when", "take.self > on.target", "fxN.created > on.value"));
}

/** Nothing of an encounter in it: jobs that go through stages, one at a time, whoever is at the bench. */
export function workshop() {
  const J: [string, string] = ["job", "Job"], [gateS, gateW] = byGm("take");
  return diagram([
    entity("app-instance", "Campaign Instance", [...people, listOf("w-jobs", "jobs", "job", "Job"), command("w-take", "Take on a job", "title:Text")], { app: "instance" }),
    entity("app-player", "Player", [called], { app: "player" }),
    entity("job", "Job", [text("j-title", "title"), one("j-stage", "stage", "stage", "Stage"), plain("j-done", "stages done"), event("j-moved", "job.moved", "job:Job"), command("j-next", "Finish this stage", "next:Text"), handles("h-moved", "Count it", "job", "j-moved")]),
    entity("stage", "Stage", [text("s-title", "title")]),
    ...gateS, starts("take", "w-take", "Campaign Instance", [["title", "Text"]]), step("cut", "Constant", [out("cut.value", "value", "Text")], { said: "Cutting" }), create("st", "stage", "Stage", [["title", "Text", "s-title"]]), create("nj", "job", "Job", [["title", "Text", "j-title"], ["stage", "Stage", "j-stage"]]), list("hold", "app-instance", "w-jobs", "Job", "gain"),
    starts("fin", "j-next", "Job", [["next", "Text"]]), get("dn", "stages done", "Number", "job", "Job", "j-done"), number("three", 3), compare("full", "Equal to"), step("no", "Refuse", [inp("no.when", "when", "Signal"), inp("no.if", "if", "Boolean")], { said: "It's finished already." }), create("st2", "stage", "Stage", [["title", "Text", "s-title"]]), put("mv", "job", "j-stage", "Stage"), publish("tell", "job", "j-moved", [J]),
    handler("cj", "h-moved", [J]), number("un", 1), change("up", { owner: "job", field: "j-done", type: "Number", way: "gain", value: 0 }),
  ], wired(...gateW, "cut.value > st.title", "take.title > nj.title", "st.created > nj.stage", "take.triggered > hold.when", "take.self > hold.target", "nj.created > hold.value",
    "fin.self > dn.source", "dn.stages done > full.first", "three.value > full.second", "fin.triggered > no.when", "full.result > no.if", "fin.next > st2.title", "fin.triggered > mv.when", "fin.self > mv.target", "st2.created > mv.value", "mv.changed > tell.when", "fin.self > tell.job",
    "cj.triggered > up.when", "cj.job > up.target", "un.value > up.value"));
}
