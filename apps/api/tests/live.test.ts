/** What a campaign instance holds while it's played, and the commands that change it: an encounter, and a workshop. */
import assert from "node:assert/strict";
import test from "node:test";
import { change, diagram, entity, number, plain, start, wired } from "./drawing.ts";
import { command, encounters, starts, workshop } from "./live-models.ts";
import { setUp } from "./helpers.ts";
import { table } from "./table.ts";

type Of = { id: string; name: string; what: string; values: { name: string; words: string }[]; commands: { id: string; name: string; asks: { name: string; options: { id: string; name: string }[] }[] }[] };
async function play(draw: () => object) {
  const s = await start(undefined, undefined, null);
  await s.draw(draw());
  const t = await table(s, { players: { Ada: { x: 0, y: 0 } } });
  const look = async (who: string) => (await t.ok(t.r + "/live", t.who[who]!)).things as Of[];
  const one = async (who: string, name: string) => (await look(who)).find((x) => x.name === name)!;
  const give = (who: string, on: string, command: string, given: object = {}) => t.call(t.r + "/live/command", t.who[who]!, { on, command, given });
  const ok = async (...of: Parameters<typeof give>) => { const r = await give(...of); assert.ok(r.status < 300, JSON.stringify(r.body)); return r.body.things as Of[]; };
  const of = (x: Of | undefined, name: string) => x?.values.find((v) => v.name === name)?.words;
  const words = async () => (await t.log()).filter((e) => e.type === "rule").map((e) => e.words as string).reverse();
  return { s, t, look, one, give, ok, of, words };
}

test("an encounter from a command to its last round: only the GM's, on things that are the same wherever they're held", async () => {
  const { s, t, look, one, give, ok, of, words } = await play(encounters);
  try {
    assert.deepEqual(s.problems(), s.problems().map(() => null));
    const gmPlayer = (await one("gm", "Throwaway run")).commands.find((c) => c.id === "c-add")!.asks[1]!.options;
    assert.equal(gmPlayer.length, 2);
    const ada = gmPlayer.find((o) => !o.name.startsWith("Loren") && /Ada|ada/.test(o.name))!, gm = gmPlayer.find((o) => o !== ada)!;
    assert.ok(ada, JSON.stringify(gmPlayer));
    await ok("gm", "instance", "c-add", { called: "Nib", player: ada.id });
    await ok("gm", "instance", "c-add", { called: "Rat", player: gm.id });
    // A player is offered nothing of the GM's, and can't give it anyway.
    assert.deepEqual((await look("Ada")).find((x) => x.id === "instance")!.commands, []);
    const nib = await one("gm", "Nib"), rat = await one("gm", "Rat"), no = await give("Ada", "instance", "c-start", { creatures: [] });
    assert.deepEqual([no.status >= 400, no.body.message], [true, "Start Encounter can't be given now, or not by you."]);
    // Their own creature is theirs to choose, and nobody else's is.
    assert.deepEqual([(await one("Ada", "Nib")).commands.map((c) => c.name), await one("Ada", "Rat")], [["Take an effect"], undefined]);
    assert.ok((await give("Ada", rat.id, "c-take", { effect: "Bleeding", rounds: 1 })).status >= 400);
    await ok("Ada", nib.id, "c-take", { effect: "Bleeding", rounds: 2 });
    // Everyone rolls their own. Nothing has begun until they have.
    await ok("gm", "instance", "c-start", { creatures: [nib.id, rat.id] });
    assert.equal(of(await one("gm", "Throwaway run"), "Current encounter"), "nothing");
    const rolls = async (who: string) => (await t.sight(who)).rolls as { id: string; name: string; yours: boolean }[];
    assert.deepEqual([(await rolls("Ada")).map((r) => [r.name, r.yours]), (await rolls("gm")).filter((r) => r.yours).map((r) => r.name)], [[["Nib", true]], ["Rat"]]);
    for (const who of ["Ada", "gm"]) await t.ok(`${t.r}/sight/rolls/${(await rolls(who)).find((r) => r.yours)!.id}/roll`, t.who[who]!, {});
    assert.equal(of(await one("gm", "Throwaway run"), "Current encounter"), "Encounter");
    assert.match(of(await one("gm", "Nib"), "Initiative")!, /^\d+$/);
    // Six ticks, each finished before the next, then the end of the round.
    const before = (await words()).length;
    await ok("gm", "instance", "c-round");
    const heard = (await words()).slice(before);
    assert.deepEqual([heard.length, heard[0], heard[1], heard.slice(-2)], [1 + 1 + 18 + 2, heard[0], "round.starting.", ["round.ending.", "round.ended."]]);
    assert.deepEqual(heard.slice(2, 20), Array.from({ length: 6 }, () => ["tick.starting.", "tick.ending.", "tick.ended."]).flat());
    assert.deepEqual([of(await one("gm", "Bleeding"), "Rounds left"), of(await one("gm", "Nib"), "Effects")], ["1", "Bleeding"]);
    // The server stops, and another carries on from the log.
    const again = await setUp([], undefined, s.t.repos), gmToo = await again.token("email|gm", "loren@example.test"), r = (await again.call(t.r + "/live", gmToo)).body.things as Of[];
    assert.deepEqual([of(r.find((x) => x.name === "Bleeding"), "Rounds left"), of(r.find((x) => x.name === "Encounter"), "Rounds played")], ["1", "1"]);
    const second = await again.call(t.r + "/live/command", gmToo, { method: "POST", json: { on: "instance", command: "c-round", given: {} } });
    assert.ok(second.status < 300, JSON.stringify(second.body));
    // At nothing it's taken off, and nothing holds it any more, so it's gone.
    assert.deepEqual([of(await one("gm", "Nib"), "Effects"), await one("gm", "Bleeding"), of(await one("gm", "Encounter"), "Rounds played")], ["nothing", undefined, "2"]);
    await again.app.close();
  } finally { await s.t.app.close(); }
});

test("a workshop, with the same blocks: jobs that change stage, and one that says it's finished", async () => {
  const { s, look, one, give, ok, of } = await play(workshop);
  try {
    assert.deepEqual(s.problems(), s.problems().map(() => null));
    await ok("gm", "instance", "w-take", { title: "A boat" });
    await ok("gm", "instance", "w-take", { title: "A cart" });
    const boat = await one("gm", "A boat");
    for (const next of ["Sanding", "Painting", "Drying"]) await ok("gm", boat.id, "j-next", { next });
    const no = await give("gm", boat.id, "j-next", { next: "More" });
    assert.equal(no.body.message, "It's finished already.");
    assert.deepEqual([of(await one("gm", "A boat"), "Stage"), of(await one("gm", "A boat"), "Stages done"), of(await one("gm", "A cart"), "Stage"), (await look("gm")).filter((x) => x.what === "Stage").length], ["Drying", "3", "Cutting", 2]);
    assert.equal((await give("gm", boat.id, "j-next", {})).body.message, "Choose next first.");
  } finally { await s.t.app.close(); }
});

test("a system with nothing drawn on the run: a player's own character still takes its commands, and says who gave them", async () => {
  const { s, look, give, of, words } = await play(() => diagram([
    entity("hero", "Hero", [plain("luck", "luck"), command("c-luck", "Press on")], { stands: "characters" }),
    starts("go", "c-luck", "Hero"), number("three", 3), change("up", { owner: "hero", field: "luck", type: "Number", way: "gain", value: 0 }),
  ], wired("go.triggered > up.when", "go.self > up.target", "three.value > up.value")));
  try {
    assert.deepEqual(s.problems(), s.problems().map(() => null));
    const ada = (await look("Ada")).find((x) => x.what === "Hero");
    // Of the run and the world they see nothing but that they're there.
    assert.deepEqual([(await look("Ada")).filter((x) => x.what !== "Hero").map((x) => [x.what, x.values.length, x.commands.length]), ada!.commands.map((c) => c.name)], [[["Run", 0, 0], ["World", 0, 0], ["User", 0, 0]], ["Press on"]]);
    const r = await give("Ada", ada!.id, "c-luck");
    assert.ok(r.status < 300, JSON.stringify(r.body));
    assert.equal(of((await look("Ada")).find((x) => x.what === "Hero"), "Luck"), "3");
    assert.ok((await words()).every((w) => !w.startsWith("The GM")), JSON.stringify(await words()));
    assert.ok((await words()).some((w) => /Press on/.test(w) && /Ada/.test(w)), JSON.stringify(await words()));
  } finally { await s.t.app.close(); }
});
