/**
 * A drawn system with four ways to move, each its own rule, and one that follows someone again when they've moved. A
 * player declares a movement, and a token's walk is told to the rules as "moved".
 */
import { apart, askMove, asks, type Drawn, diagram, each, entity, event, field, handler, handles, isa, listOf, n, number, onlyIf, plain, pointing, publish, read, start, tile, values, where, wired } from "./drawing.ts";

const enumOf = (id: string, name: string, of: string, words: string) => field(id, name, words, { kind: "enum", id: of });

export async function fourMoves(s: Awaited<ReturnType<typeof start>>) {
  const kinds = ["evade", "follow", "pursue"], rules = ["go", ...kinds];
  const model = [values("how", "Method", "walk", "fly"), values("st", "Strategy", ...kinds),
    entity("action", "Action", [plain("a1", "name", "Text")]), entity("move", "Move", [enumOf("m1", "strategy", "st", "Strategy"), enumOf("m2", "method", "how", "Method")], { kindOf: "action" }),
    entity("movement", "Movement", [field("v1", "speeds", "Map of Method to Integer", { kind: "map", key: "how", value: { kind: "primitive", name: "Integer" } }), listOf("v2", "actions", "action", "Action")]),
    entity("character", "Character", [], { kindOf: "creature", stands: "characters" }),
    entity("creature", "Creature", [plain("c1", "name", "Text"), field("c2", "movement", "Movement", { kind: "entity", id: "movement" }), listOf("c3", "followers", "creature", "Creature"),
      event("dec", "movement declared", "mover:Creature, action:Action, target:One of Creature, Position", "declared"), event("moved", "moved", "who:Creature", "moved"),
      ...rules.map((k) => handles("r-" + k, k, "creature", "dec")), handles("r-again", "Follow again", "creature", "moved")], { stands: "creatures" })];
  await s.draw(diagram(model));
  const { id: list } = s.sys.vocabulary.enums.find((e: any) => e.name === "Strategy");
  const strategy = (name: string, test: object[]) => s.make("condition", name, [{ id: "act", name: "act", type: "action" }], [n("as", "isa", [{ from: "inputs", port: "act" }], { pick: "move" }), n("r", "read", [{ from: "as" }], { path: ["strategy"] }), ...test]);
  const is: Record<string, any> = { go: await strategy("No strategy", [n("e", "equals", [{ from: "r" }, { value: null }]), n("b", "all", [{ from: "as", port: "is" }, { from: "e" }]), n("result", "result", [{ from: "b" }])]) };
  for (const k of kinds) is[k] = await strategy("Strategy is " + k, [n("l", "enum", [], { list }), n("p", "select", [{ from: "l" }], { pick: k }), n("e", "equals", [{ from: "r" }, { from: "p" }]), n("result", "result", [{ from: "e" }])]);
  const speed = await s.make("formula", "Speed", [{ id: "who", name: "who", type: "creature" }, { id: "act", name: "act", type: "action" }], [n("m", "read", [{ from: "inputs", port: "who" }], { path: ["movement", "speeds"] }), n("as", "isa", [{ from: "inputs", port: "act" }], { pick: "move" }), n("by", "read", [{ from: "as" }], { path: ["method"] }), n("l", "lookup", [{ from: "m" }, { from: "by" }]), n("result", "result", [{ from: "l" }])]);

  const cards: Drawn[] = [], wires: string[] = [];
  for (const k of rules) {
    const to = k === "go" ? isa("goAs", "position", "Position") : isa(k + "As", "creature", "Creature");
    cards.push(handler(k, "r-" + k, [["mover", "Creature"], ["action", "Action"], ["target", "One of Creature, Position"]]), asks(k + "If", is[k]), onlyIf(k + "Gate"), to, tile(k + "Speed", speed), askMove(k + "Ask"));
    wires.push(`${k}.triggered > ${k}Gate.when`, `${k}.action > ${k}If.act`, `${k}If.result > ${k}Gate.if`, `${k}Gate.yes > ${k}Ask.when`, `${k}.mover > ${k}Ask.thing`, `${k}.target > ${k}As.thing`, `${k}.mover > ${k}Speed.who`, `${k}.action > ${k}Speed.act`, `${k}Speed.result > ${k}Ask.most`);
    if (k !== "go") { cards.push(where(k + "There")); wires.push(`${k}As.as > ${k}There.thing`); }
  }
  cards.push(where("evadeHere"), pointing("evadeTo", "away from"), where("followHere"), number("near", 5), pointing("followTo", "toward"));
  wires.push("goAs.as > goAsk.to", "pursueThere.position > pursueAsk.to",
    "evade.mover > evadeHere.thing", "evadeHere.position > evadeTo.from", "evadeThere.position > evadeTo.other", "evadeSpeed.result > evadeTo.feet", "evadeTo.position > evadeAsk.to",
    // Within five feet of who it follows, on the side it comes from.
    "follow.mover > followHere.thing", "followThere.position > followTo.from", "followHere.position > followTo.other", "near.value > followTo.feet", "followTo.position > followAsk.to");
  // Who it follows has moved: everyone the model says is following asks to move again.
  cards.push(handler("again", "r-again", [["who", "Creature"]]), read("list", "Creature", ["followers", "Creature[]", { root: "creature", path: [], owner: "creature", field: "c3" }]), each("loop", "Creature"), where("aThere"), where("aHere"), number("aNear", 5), pointing("aTo", "toward"), askMove("aAsk"));
  wires.push("again.triggered > aAsk.when", "again.who > list.source", "list.followers > loop.collection", "loop.current > aAsk.thing", "loop.current > aHere.thing", "again.who > aThere.thing", "aThere.position > aTo.from", "aHere.position > aTo.other", "aNear.value > aTo.feet", "aTo.position > aAsk.to");
  await s.draw(diagram([...model, ...cards], wired(...wires)));
}
