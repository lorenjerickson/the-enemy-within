/** The campaign instance: chosen on Platform, there while a run is played, and told of each character that joins it. */
import assert from "node:assert/strict";
import test from "node:test";
import { INSTANCES, PICKS, withPlatform } from "@wanderlust/engine/system/platform";
import { change, diagram, eachOwn, entity, event, type Drawn, field, handles, holds, inp, listOf, number, out, plain, start, step, wired } from "./drawing.ts";
import { command, create, starts } from "./live-models.ts";
import { setUp } from "./helpers.ts";
import { table } from "./table.ts";

const one = (id: string, name: string, of: string, words: string) => field(id, name, words, { kind: "entity", id: of });
/** Whoever joins is added to the campaign instance, knows which one they're in, and gets a badge; the GM can have one of them roll. */
function model(more: { steps?: Drawn[]; wires?: string[]; joined?: string; carries?: string } = {}) {
  const drawn = withPlatform(diagram([
    entity("user", "User"), entity("badge", "Badge", [plain("b-n", "number")]),
    entity("character", "Character", [one("c-in", "campaign instance", "instance", "Campaign Instance"), one("c-badge", "badge", "badge", "Badge"), plain("c-luck", "luck")], { stands: "characters" }),
    entity("instance", "Campaign Instance", [listOf("i-chars", "characters", "character", "Character"), one("i-last", "last asked", "character", "Character"), plain("i-count", "count"), event("e-joined", "characterJoined", more.carries ?? "character:Character"), handles("h-joined", "Add them", "instance", "e-joined"), command("k-ask", "Ask for a check", "who:Character")]),
    eachOwn("on", "h-joined", "Campaign Instance", [["character", "Character"]]), number("un", 1),
    holds("add", { owner: "instance", field: "i-chars", type: "List of Character", way: "gain" }, "Character"), holds("into", { owner: "character", field: "c-in", type: "Campaign Instance", way: "becomes" }, "Campaign Instance"),
    create("made", "badge", "Badge", [["number", "Number", "b-n"]]), holds("wear", { owner: "character", field: "c-badge", type: "Badge", way: "becomes" }, "Badge"), change("count", { owner: "instance", field: "i-count", type: "Number", way: "gain", value: 0 }),
    starts("ask", "k-ask", "Campaign Instance", [["who", "Character"]]), step("d", "Constant", [out("d.value", "value", "Dice formula")], { dice: "1d20" }),
    step("rq", "Request Roll", [inp("rq.when", "when", "Signal"), inp("rq.if", "if", "Boolean"), inp("rq.who", "who", "Any"), inp("rq.roll", "roll", "Dice formula"), out("rq.rolled", "rolled", "Signal"), out("rq.total", "total", "Number")], { rollLabel: "Perception" }),
    change("luck", { owner: "character", field: "c-luck", type: "Number", way: "becomes", value: 0 }), holds("last", { owner: "instance", field: "i-last", type: "Character", way: "becomes" }, "Character"), ...(more.steps ?? []),
  ], wired("on.triggered > add.when", "on.self > add.target", "on.character > add.value", "on.triggered > into.when", "on.character > into.target", "on.self > into.value",
    "un.value > made.number", "on.triggered > wear.when", "on.character > wear.target", "made.created > wear.value", "on.triggered > count.when", "on.self > count.target", "un.value > count.value",
    "ask.triggered > rq.when", "ask.who > rq.who", "d.value > rq.roll", "rq.rolled > luck.when", "ask.who > luck.target", "rq.total > luck.value", "rq.rolled > last.when", "ask.self > last.target", "ask.who > last.value", ...(more.wires ?? [])))) as any;
  const at = (id: string) => drawn.cards.find((c: any) => c.app === "platform").rows.find((r: any) => r.id === id);
  for (const { field: f, what } of PICKS) { const id = ({ User: "user", "Campaign Instance": "instance" } as Record<string, string>)[what]; if (id) at(f).fieldType = { kind: "list", of: { kind: "entity", id } }; }
  if (more.joined !== "") at(INSTANCES).event = more.joined ?? "e-joined";
  return drawn;
}
const value = (t: any, name: string) => t.values.find((v: any) => v.name === name)?.words;

test("each character that joins a run is added to its campaign instance, placed or not, and then the GM can ask one for a roll that their player makes", async () => {
  const s = await start(undefined, undefined, null);
  try {
    await s.draw(model());
    assert.deepEqual(s.problems(), s.problems().map(() => null));
    assert.deepEqual(s.sys.drawn.flatMap((d: any) => d.note ?? []), []); // self is the campaign instance, though the event doesn't carry it
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Bob: { x: 10, y: 0 } }, unplaced: ["Cat"] });
    const look = async (who = "gm") => (await t.ok(t.r + "/live", t.who[who]!)) as any, at = (v: any, name: string) => v.things.find((x: any) => x.name === name);
    const v = await look(), run = at(v, "Throwaway run");
    assert.deepEqual([v.problems, run.id, run.what, value(run, "Characters"), value(run, "Count")], [[], "instance", "Campaign Instance", "Ada, Bob, Cat", "3"]);
    assert.deepEqual([at(v, "Cat").what, value(at(v, "Cat"), "Campaign instance"), value(at(v, "Ada"), "Badge")], ["Character", "Throwaway run", "Badge"]);
    // The same each time, with a badge of their own.
    assert.deepEqual(await look(), v);
    const badges = v.things.filter((x: any) => x.what === "Badge").map((x: any) => x.id);
    assert.equal(new Set(badges).size, 3);
    // The one asked makes the roll, on the map or not; and what came of it is kept beside who has joined.
    for (const [name, other] of [["Ada", "Bob"], ["Cat", "Ada"]] as const) {
      const who = at(v, name).id;
      await t.ok(t.r + "/live/command", s.gm, { on: "instance", command: "k-ask", given: { who } });
      const rolls = async (w: string) => ((await t.ok(t.r + "/sight", t.who[w]!)) as any).rolls as any[], roll = (await rolls(name)).find((r) => r.yours)?.id;
      assert.deepEqual([!!roll, (await rolls(other)).length, (await rolls("gm")).map((r) => r.yours)], [true, 0, [false]]);
      assert.ok((await t.call(`${t.r}/sight/rolls/${roll}/roll`, t.who[other]!, {})).status >= 400);
      await t.ok(`${t.r}/sight/rolls/${roll}/roll`, t.who[name]!, {});
      const now = await look();
      assert.match(value(at(now, name), "Luck"), /^\d+$/);
      assert.deepEqual([value(at(now, "Throwaway run"), "Last asked"), value(at(now, "Throwaway run"), "Characters")], [name, "Ada, Bob, Cat"]);
    }
    const again = await setUp([], undefined, s.t.repos), gm = await again.token("email|gm", "loren@example.test");
    assert.deepEqual((await again.call(t.r + "/live", gm)).body, await look());
    await again.app.close();
    // Whoever leaves the run is no longer in it.
    await t.ok(t.r + "/commands", s.gm, { idempotencyKey: "throwaway-end", command: { type: "end-session", summary: "" } });
    await t.ok(t.c + "/my-character/leave", t.who.Bob!, {});
    assert.equal(value(at(await look(), "Throwaway run"), "Characters"), "Ada, Cat");
    await t.ok(t.c + "/players", s.gm, { email: "bob@example.test", name: "Bob's player", run: { id: t.run, mode: "new" } });
    await t.ok(`${t.c}/my-character/runs/${t.run}/join`, t.who.Bob!, {});
    const back = value(at(await look(), "Throwaway run"), "Characters");
    assert.deepEqual(back.split(", ").sort(), ["Ada", "Bob", "Cat"]);
  } finally { await s.t.app.close(); }
});

test("without an event chosen it's there and hears of no one; one that rolls, or carries what the app doesn't know, says so and changes nothing", async () => {
  const s = await start(undefined, undefined, null);
  try {
    await s.draw(model({ joined: "" }));
    const t = await table(s, { players: { Ada: { x: 0, y: 0 } } }), look = async (who = "gm") => (await t.ok(t.r + "/live", t.who[who]!)) as any, run = (v: any) => v.things.find((x: any) => x.id === "instance");
    assert.deepEqual([(await look()).problems, value(run(await look()), "Characters")], [[], "nothing"]);
    const other = async (m: object) => { await s.draw(m); const u = await table(s, { players: { Ada: { x: 0, y: 0 } } }); return { gm: await u.ok(u.r + "/live", u.who.gm!) as any, ada: await u.ok(u.r + "/live", u.who.Ada!) as any }; };
    const rolls = await other(model({ steps: [step("e", "Constant", [out("e.value", "value", "Dice formula")], { dice: "1d20" }), step("rd", "Roll dice", [inp("rd.formula", "formula", "Dice formula"), out("rd.total", "total", "Number")]), change("more", { owner: "instance", field: "i-count", type: "Number", way: "gain", value: 0 })], wires: ["e.value > rd.formula", "rd.total > more.value", "on.triggered > more.when", "on.self > more.target"] }));
    assert.deepEqual([rolls.gm.problems, rolls.ada.problems, value(run(rolls.gm), "Characters"), value(run(rolls.gm), "Count")], [["Ada joined, but the rules couldn't finish: Nothing can be rolled as a character joins."], [], "nothing", "nothing"]);
    const carries = await other(model({ carries: "character:Character, luck:Number" }));
    assert.deepEqual(carries.gm.problems, ["Ada joined, but the rules couldn't finish: “characterJoined” carries luck, and all the app knows is the character and the campaign instance."]);
  } finally { await s.t.app.close(); }
});
