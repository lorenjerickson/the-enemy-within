/** The effects a system comes with and the sounds they play, and a world's own beside them. */
import assert from "node:assert/strict";
import test from "node:test";
import { memoryObjects } from "@wanderlust/services";
import { withBuiltIns } from "@wanderlust/engine/system/platform";
import { diagram, entity, field, listOf, start } from "./drawing.ts";

test("a system's effects are in every world on it, which picks them as they are and can't change them; a copy is the world's own", async () => {
  const objects = memoryObjects(), s = await start(undefined, undefined, undefined, objects);
  try {
    const first = withBuiltIns(diagram([]) as never) as any, app = (is: string) => first.cards.find((c: any) => c.app === is), row = (is: string, fx: string) => app(is).rows.find((r: any) => r.fx === fx).id, effect = app("effect").id;
    // The designer uploads a sound, and it's the system's once the drawing is saved with it.
    const ask = (json: object) => s.t.call(`/systems/${s.sys.id}/sounds`, s.gm, { method: "POST", json });
    assert.equal((await ask({ name: "Hat.png", contentType: "image/png", bytes: 4, use: "other" })).status, 400);
    const ticket = (await ask({ name: "crackle.ogg", contentType: "audio/ogg", bytes: 4, use: "other" })).body;
    objects.upload(ticket.url, new Uint8Array(4), "audio/ogg");
    first.cards.push(entity("brazier", "Brazier", [field("b-burns", "burns", "Effect", { kind: "entity", id: effect }), listOf("b-also", "also", effect, "Effect")], { values: { "b-burns": "fire", "b-also/1": "crackling" } }));
    app("world").rows.push(listOf("w-braziers", "braziers", "brazier", "Brazier"));
    first.library = { media: [{ id: ticket.assetId, name: "crackle.ogg", contentType: "audio/ogg" }], things: [
      { id: "fire", is: app("visualEffect").id, values: { [row("effect", "name")]: "Green fire", [row("visualEffect", "layers")]: ["l1"], [row("effect", "blocks") + "/" + app("blockingType").rows.find((r: any) => r.name === "light").id]: true } },
      { id: "l1", is: app("effectLayer").id, values: { [row("effectLayer", "colors")]: ["#00ff00"], [row("effectLayer", "amount")]: 200 } },
      { id: "crackling", is: app("audioEffect").id, values: { [row("effect", "name")]: "Crackling", [row("audioEffect", "media")]: ticket.assetId } }] };
    const loud = structuredClone(first); loud.library.things[2].values[row("audioEffect", "volume")] = 4;
    const refused = await s.t.call(`/systems/${s.sys.id}/diagram`, s.gm, { method: "PUT", json: { diagram: loud, revision: s.sys.revision } });
    assert.ok(refused.status >= 400); assert.match(JSON.stringify(refused.body), /Crackling: Volume has to be from 0 to 1/);
    await s.draw(first);
    assert.deepEqual(s.problems().filter(Boolean), []);
    assert.deepEqual([s.sys.diagram.library.things.length, (await s.t.call(`/systems/${s.sys.id}/sounds`, s.gm)).body.sounds.map((x: any) => [x.id, x.name])], [3, [[ticket.assetId, "crackle.ogg"]]]);

    const w = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id;
    const call = (path: string, method = "GET", json?: object, ifMatch?: number) => s.t.call(w + path, s.gm, { method, ...(json && { json }), ...(ifMatch !== undefined && { ifMatch }) });
    const list = async (key: string) => (await call("/holds")).body.find((l: any) => l.key === key), heard = (await call("/media/system")).body;
    assert.deepEqual([heard.system, heard.sounds.map((x: any) => x.name)], ["From nothing", ["crackle.ogg"]]);
    assert.deepEqual((await list("effects")).things.map((t: any) => [t.id, t.name, t.system]), [["crackling", "Crackling", true], ["fire", "Green fire", true]].sort((a: any, b: any) => (a[1] < b[1] ? -1 : 1)));
    const fire = (await list("effects")).things.find((t: any) => t.id === "fire");
    assert.equal(fire.values.blocks.light, true);
    for (const method of ["PATCH", "DELETE"]) assert.ok((await call("/holds/fire", method, method === "PATCH" ? { values: { ...fire.values, name: "Mine" } } : undefined, 0)).status >= 400, method);

    // A new one starts with them: those very ones. One can be taken out, and it stays out.
    const made = (await call("/holds", "POST", { in: "braziers", is: "brazier", values: {} })).body, brazier = async () => (await list("braziers")).things[0];
    assert.deepEqual([made.values.burns, made.values.also], ["fire", ["crackling"]]);
    const none = await call(`/holds/${made.id}`, "PATCH", { values: { burns: null, also: ["fire", "crackling"] } }, made.revision);
    assert.equal(none.status, 200, JSON.stringify(none.body));
    assert.deepEqual([(await brazier()).values.burns, (await brazier()).values.also], [null, ["fire", "crackling"]]);

    // The world's own version has layers of its own, and is picked beside the system's.
    const copy = await call("/holds", "POST", { in: "effects", is: fire.is, values: { ...fire.values, name: "Blue fire" } });
    assert.equal(copy.status, 201, JSON.stringify(copy.body));
    assert.equal(copy.body.values.layers.length, 1);
    assert.notEqual(copy.body.values.layers[0], "l1");
    const mixed = await call(`/holds/${made.id}`, "PATCH", { values: { burns: copy.body.id, also: [copy.body.id, "fire", copy.body.id] } }, (await brazier()).revision);
    assert.equal(mixed.status, 200, JSON.stringify(mixed.body));
    assert.deepEqual([(await brazier()).values.burns, (await brazier()).values.also], [copy.body.id, [copy.body.id, "fire", copy.body.id]]);

    // One that's gone from the system is gone from what had it, and nothing else is.
    first.library.things = first.library.things.filter((t: any) => t.id === "crackling");
    first.cards.find((c: any) => c.id === "brazier").values = {};
    await s.draw(first);
    assert.deepEqual([(await list("effects")).things.map((t: any) => t.name).sort(), (await brazier()).values.also], [["Blue fire", "Crackling"], [copy.body.id, copy.body.id]]);
    assert.ok((await call("/holds/loose")).status < 300);
  } finally { await s.t.app.close(); }
});
