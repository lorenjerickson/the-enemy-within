import assert from "node:assert/strict";
import test from "node:test";
import { withBuiltIns } from "@wanderlust/engine/system/platform";
import { diagram, entity, field, listOf, mapOf, n, start, values } from "./drawing.ts";

const text = (id: string, name: string) => field(id, name, "Text", { kind: "primitive", name: "Text" });
const to = (id: string, name: string, ref: string, type: string) => ({ id, group: "Relationships", name, ref, type }) as never;

test("a relationship to what the engine has a field for is that field: no token beside a token 2, nor a description", () => {
  const d = withBuiltIns(diagram([entity("words", "Disclosed Description", [text("w", "public")]), entity("tok", "Token", []), entity("relic", "Item", [text("r", "name"), to("r-d", "description", "words", "Disclosed Description")]), entity("beast", "Creature", [text("b", "name"), to("b-t", "token", "tok", "Token")])])) as any;
  const rows = (id: string) => d.cards.find((c: any) => c.id === id).rows.map((r: any) => [r.id, r.name, r.group, r.app ?? null]);
  assert.deepEqual([rows("beast"), rows("relic")], [[["b", "name", "Fields", null], ["b-t", "token", "Fields", true]], [["r", "name", "Fields", null], ["r-d", "description", "Fields", true], ["app-item-discoveries", "discoveries", "Fields", true]]]);
});

test("two fields that were put beside each other are one again, and what the world had in either is in it", async () => {
  const s = await start();
  try {
    // The engine's was put beside the designer's own, because theirs was of something else then.
    const drawn = (is: [string, string]) => diagram([entity("words", "Disclosed Description", []), { ...(entity("notes", "Notes", []) as object), kindOf: "words" } as never, entity("relic", "Item", [text("r", "name"), field("r-d", "description", is[1], { kind: "entity", id: is[0] })])]);
    await s.draw(withBuiltIns(drawn(["notes", "Notes"])));
    assert.deepEqual(Object.keys(((await s.t.repos.systems.byId((await s.t.call("/me", s.gm)).body.id as never, s.sys.id))!.bundle as any).kinds.relic.fields), ["name", "description", "description2", "discoveries"]);
    const rowOf = s.sys.diagram.cards.find((c: any) => c.id === "relic").rows.find((x: any) => x.name === "description 2").id;
    // What's drawn on theirs still reads it.
    await s.make("condition", "Is noted", [{ id: "what", name: "what", type: "relic" }], [n("d", "read", [{ from: "inputs", port: "what" }], { path: ["description"] }), n("set", "isset", [{ from: "d" }]), n("result", "result", [{ from: "set", port: "is" }])]);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", send = async (method: string, path: string, json?: object, ifMatch?: number) => { const r = await s.t.call(at + path, s.gm, { method, ...(json ? { json } : {}), ...(ifMatch === undefined ? {} : { ifMatch }) }); assert.ok(r.status < 300, JSON.stringify(r.body)); return r.body; };
    const [a, b] = [await send("POST", "", { in: "items", is: "relic", values: { name: "Crown" } }), await send("POST", "", { in: "items", is: "relic", values: { name: "Sword" } })], under = async (thing: string, fieldIs: string, is: string) => (await send("POST", "", { in: { thing, field: fieldIs, under: null }, is, values: {} })).id;
    const [old, theirs, newer] = [await under(a.id, "description", "notes"), await under(b.id, "description", "notes"), await under(b.id, "description2", "words")];
    const d = structuredClone(s.sys.diagram), r = d.cards.find((c: any) => c.id === "relic").rows.find((x: any) => x.id === "r-d"); Object.assign(r, { type: "Disclosed Description", fieldType: { kind: "entity", id: "words" } });
    await s.draw(d);
    const rows = s.sys.diagram.cards.find((c: any) => c.id === "relic").rows; assert.deepEqual(rows.filter((x: any) => /desc/.test(x.name)).map((x: any) => [x.name, x.was]), [["description", rowOf]]);
    const now = async () => (await send("GET", "")).find((l: any) => l.key === "items").things, its = async () => (await now()).map((t: any) => [t.name, t.values.description, "description2" in t.values]);
    assert.deepEqual(await its(), [["Crown", old, false], ["Sword", newer, false]]);
    await s.draw(structuredClone(s.sys.diagram));
    assert.deepEqual((await its())[0], ["Crown", old, false], "and it's still that the next time");
    // Once it's saved it's kept as it is now, and what's taken out doesn't come back.
    const crown = (await now())[0];
    await send("PATCH", `/${crown.id}`, { values: { ...crown.values, description: null } }, crown.revision);
    assert.deepEqual((await its())[0], ["Crown", null, false]);
    assert.ok(theirs);
  } finally { await s.t.app.close(); }
});

test("a field that was called something else before doesn't stop another from having its old name", async () => {
  const s = await start();
  try {
    const kinds = values("slot", "Equipment Slot", "hand"), relic = entity("relic", "Item", [text("r", "name")]), gear = (id: string, name: string) => mapOf(id, name, ["slot", "Equipment Slot"], ["relic", "Item"]), beast = (...rows: object[]) => diagram([kinds, relic, entity("beast", "Creature", [text("b", "name"), ...(rows as never[])])]);
    await s.draw(beast(gear("one", "equipment")));
    // Renamed, and then another with the name it had; in either order.
    await s.draw(beast(gear("two", "equipment"), gear("one", "worn")));
    const fields = async () => ((await s.t.repos.systems.byId((await s.t.call("/me", s.gm)).body.id as never, s.sys.id))!.bundle as any).kinds.beast.fields, all = await fields();
    assert.deepEqual([all.equipment.row, all.equipment2.row, all.equipment2.name], ["one", "two", "equipment"]);
    await s.draw(beast(gear("one", "worn"), gear("two", "equipment"), listOf("three", "bag", "relic", "Item")));
    assert.deepEqual([(await fields()).equipment.row, (await fields()).equipment2.row], ["one", "two"]);
    // One that comes from a kind of it, with the same old name.
    const hero = (...rows: object[]) => ({ ...(entity("hero", "Character", rows as never[]) as object), kindOf: "beast" }), both = (mine: object[], theirs: object[]) => { const d = beast(...mine); return { ...d, cards: [...d.cards, hero(...theirs)] }; };
    await s.draw(both([gear("one", "worn")], [gear("six", "carried")]));
    await s.draw(both([gear("one", "worn")], [gear("six", "equipment")]));
    await s.draw(both([gear("one", "worn"), gear("six", "equipment")], []));
    assert.deepEqual(Object.values(await fields()).map((f: any) => f.name).filter((n) => n !== "name" && !/token/.test(n)), ["worn", "equipment"]);
    // Two that are called the same are still refused.
    await assert.rejects(s.draw(beast(gear("one", "worn"), gear("two", "equipment"), text("four", "equipment"))), /Creature already has equipment/);
  } finally { await s.t.app.close(); }
});
