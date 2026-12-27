/** What a map holds for a key, in a condition a rule asks. No entry, no key and no map are all nothing, which "Use a default" fills in. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { asks, diagram, entity, event, field, handler, handles, mapOf, n, publish, start, values, wired } from "./drawing.ts";

test("a map on an entity, looked in by a key from elsewhere or a chosen one: whatever is missing is nothing, and the rule carries on", async () => {
    for (const [thing, inner, map, asker, by, all] of [["creature", "movement", "speeds", "move", "method", ["walk", "swim"]], ["kiln", "shelf", "heats", "firing", "glaze", ["matte", "clear"]]] as [string, string, string, string, string, string[]][]) {
    const s = await start();
    try {
      const up = (w: string) => w[0]!.toUpperCase() + w.slice(1), at = (from: string, port?: string) => ({ from, ...(port ? { port } : {}) }), Kind = up(by) + " type";
      const model = [values("en", Kind, ...all), entity(inner, up(inner), [{ ...mapOf("f1", map, ["en", Kind], ["", "Integer"]), fieldType: { kind: "map", key: "en", value: { kind: "primitive", name: "Integer" } } } as never]), entity(asker, up(asker), [field("f2", by, Kind, { kind: "enum", id: "en" })]),
        entity(thing, up(thing), [field("f3", inner, up(inner), { kind: "entity", id: inner }), event("ev", "began", `who:${up(thing)}, ask:${up(asker)}`), event("yes", "allowed", `who:${up(thing)}`), handles("h", "Begin", thing, "ev")])];
      await s.draw(diagram(model));
      const list = s.sys.enums.find((e: any) => e.name === Kind).id;
      const keys = { asked: [n("k", "read", [at("inputs", "ask")], { path: [by] })], chosen: [n("e", "enum", [], { list }), n("k", "select", [at("e")], { pick: all[1] })] };
      for (const [name, key] of Object.entries(keys)) for (const [or, rest] of [["plain", at("l")], ["or 25", at("d")]] as const) {
        const c = await s.make("condition", `${up(thing)} ${name} ${or}`, [{ id: "who", name: "who", type: thing }, { id: "ask", name: "ask", type: asker }], [n("a", "read", [at("inputs", "who")], { path: [inner] }), n("b", "read", [at("a")], { path: [map] }), ...key, n("l", "lookup", [at("b"), at("k")]),
          ...(or === "plain" ? [] : [n("d", "else", [at("l"), { value: 25 }])]), n("c", "compare", [rest, { value: 20 }], { op: ">=" }), n("result", "result", [at("c")])]);
        await s.draw(diagram([...model, handler("on", "h", [["who", up(thing)], ["ask", up(asker)]]), asks("q", c), publish("p", thing, "yes", [["who", up(thing)]])], wired("on.who > q.who", "on.ask > q.ask", "q.result > p.when", "on.who > p.who")));
        assert.deepEqual(s.problems(), [null]);
        const go = async (held: object | undefined, k?: string) => (await s.send({ type: "ev", who: { $is: thing, [inner]: { $is: inner, ...(held ? { [map]: held } : {}) } }, ask: { $is: asker, ...(k ? { [by]: k } : {}) } })).types.includes("allowed");
        const [one, two] = all as [string, string], gone = or !== "plain";
        assert.deepEqual([await go({ [one]: 30, [two]: 10 }, one), await go({ [one]: 10, [two]: 30 }, two)], [name === "asked", true]);
        assert.deepEqual([await go({ [one]: 10 }, two), await go(undefined, two), await go({ [one]: 10, [two]: 10 })], [gone, gone, name === "asked" && gone], `${name} ${or}: no entry, no map, no key`);
      }
    } finally { await s.t.app.close(); }
    }
});
