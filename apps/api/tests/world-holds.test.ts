/** A world holds what its system's World entity says: the GM adds those and fills in their fields, and World's own rules see them. */
import assert from "node:assert/strict";
import test from "node:test";
import { memoryObjects } from "@wanderlust/services";
import { withBuiltIns, WORLD_READY } from "@wanderlust/engine/system/platform";
import { change, diagram, each, entity, field, handler, handles, listOf, plain, read, start, values, wired } from "./drawing.ts";

const text = (id: string, name: string) => plain(id, name, "Text");
/** A World with characters, and foes once `foes` is on, that adds up everyone's Strength when it's ready. */
const model = (foes = false, skills = false) => {
  const drawn = withBuiltIns(diagram([
    values("ability", "Ability", "Constitution", "Wisdom"),
    entity("pc", "Character", [text("p-name", "name"), plain("p-str", "Strength"), field("p-scores", "scores", "Map of Ability to Number", { kind: "map", key: "ability", value: { kind: "primitive", name: "Number" } }), listOf("p-skills", "skills", "skill", "Skill")], { values: { "p-str": 10, "p-scores/abilityWisdom": 9 } }),
    entity("skill", "Skill", [text("s-name", "name")]), entity("beast", "Beast", [text("b-name", "name")]), entity("wolf", "Wolf", [], { kindOf: "beast" }),
    entity("world", "World", [listOf("w-pcs", "characters", "pc", "Character"), ...(foes ? [listOf("w-foes", "foes", "beast", "Beast")] : []), ...(skills ? [listOf("w-skills", "skills", "skill", "Skill")] : []), plain("w-sum", "strength in all"), handles("h", "Add up", "platform", WORLD_READY)], { values: { "w-sum": 0 } }),
    handler("ready", "h", [["world", "World"], ["gmUser", "User"]]), read("who", "World", ["characters", "Character[]", { root: "world", owner: "world", field: "w-pcs" }]), each("e", "Character"),
    read("str", "Character", ["Strength", "Number", { root: "pc", owner: "pc", field: "p-str" }]), change("add", { owner: "world", field: "w-sum", type: "Number", way: "gain", value: 0 }),
  ], wired("ready.world > who.source", "who.characters > e.collection", "e.current > str.source", "ready.triggered > add.when", "ready.world > add.target", "str.Strength > add.value"))) as any;
  drawn.cards.find((c: any) => c.app === "platform").rows.find((r: any) => r.id === WORLD_READY).type = "world:World, gmUser:User";
  return drawn;
};

test("a character is added to a world by its system's own fields, changed and removed, and the world's rules see it", async () => {
  const s = await start();
  try {
    await s.draw(model());
    assert.deepEqual(s.problems().filter(Boolean), []);
    const w = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id, at = w + "/holds";
    const lists = async () => (await s.t.call(at, s.gm)).body as any[], home = async () => { const r = (await s.t.call(w + "/start", s.gm, { method: "POST", json: {} })).body; assert.equal(r.problem, null); return Object.fromEntries(r.world.values.map((v: any) => [v.name, v.words])); };
    const [list] = await lists();
    assert.deepEqual([(await lists()).length, list.key, list.label, list.things, list.can.map((c: any) => c.name)], [4, "characters", "Characters", [], ["Character"]]);
    assert.deepEqual(list.can[0].blanks.map((b: any) => [b.label, b.type, b.keys, b.starts, b.holds]), [["Name", "text", null, null, ""], ["Token", "pick", null, null, "Token"], ["Strength", "number", null, 10, ""], ["Scores", "number", ["constitution", "wisdom"], { wisdom: 9 }, ""], ["Skills", "pick", null, null, "Skill"], ["ControlledBy", "choice", null, "game master", ""]]);

    const add = (json: object) => s.t.call(at, s.gm, { method: "POST", json });
    const made = await add({ in: "characters", is: "pc", values: { name: "Annika", Strength: 15, scores: { constitution: 12, wisdom: null } } });
    assert.equal(made.status, 201, JSON.stringify(made.body));
    assert.deepEqual([made.body.name, made.body.what, made.body.values], ["Annika", "Character", { name: "Annika", Strength: 15, scores: { constitution: 12, wisdom: null }, skills: null, token: null, controlledBy: "game master" }]);
    assert.equal((await add({ in: "characters", is: "pc", values: { name: "Bram" } })).body.values.Strength, 10, "what isn't said is as it starts");
    assert.deepEqual([await home(), await home()].map((h) => [h.Characters, h["Strength in all"]]), [["Annika, Bram", "25"], ["Annika, Bram", "25"]], "the same each time it's opened");

    for (const [json, why] of [[{ in: "characters", is: "beast", values: {} }, /can't have one of those/], [{ in: "foes", is: "beast", values: {} }, /no such list/], [{ in: "characters", is: "pc", values: { Strength: "strong" } }, /Strength has to be a number/]] as const) {
      const r = await add(json);
      assert.equal(r.status, 400); assert.match(r.body.message, why);
    }

    const save = (values: object, ifMatch: number) => s.t.call(`${at}/${made.body.id}`, s.gm, { method: "PATCH", ifMatch, json: { values } });
    const changed = await save({ name: "Annika", Strength: 8, scores: null }, made.body.revision);
    assert.equal(changed.status, 200, JSON.stringify(changed.body));
    assert.equal((await save({ Strength: 20 }, made.body.revision)).status, 409, "someone saved since");
    assert.deepEqual([(await home())["Strength in all"], (await lists())[0].things.map((t: any) => [t.name, t.values.Strength])], ["18", [["Annika", 8], ["Bram", 10]]]);

    // The designer renames a field and gives World another list: what's there stays, and there's one more to fill.
    const next = model(true);
    next.cards.find((c: any) => c.id === "pc").rows.find((r: any) => r.id === "p-str").name = "Might";
    await s.draw(next);
    const now = await lists();
    assert.deepEqual([now.map((l) => [l.label, l.can.map((c: any) => c.name)]), now[0].things[0].values.Strength, now[0].can[0].blanks[2].label], [[["Characters", ["Character"]], ["Foes", ["Beast", "Wolf"]], ["Creatures", ["Creature", "Character"]], ["Items", ["Item"]], ["Effects", ["Effect", "Audio Effect", "Visual Effect"]]], 8, "Might"]);
    assert.equal((await add({ in: "foes", is: "wolf", values: { name: "Grey" } })).body.what, "Wolf");

    assert.equal((await s.t.call(`${at}/${made.body.id}`, s.gm, { method: "DELETE", ifMatch: changed.body.revision })).status, 204);
    assert.deepEqual((await lists()).map((l) => l.things.map((t: any) => t.name)), [["Bram"], ["Grey"], [], [], []]);

    const other = await s.t.token("email|someone", "someone@example.test");
    assert.ok([403, 404].includes((await s.t.call(at, other)).status), "it's the GM's own");
  } finally { await s.t.app.close(); }
});

test("a Turn of the Century world has none", async () => {
  const s = await start();
  try {
    const w = (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Fog", systemId: "turn-of-the-century" } })).body;
    assert.deepEqual((await s.t.call(`/worlds/${w.id}/holds`, s.gm)).body, []);
  } finally { await s.t.app.close(); }
});

test("a character's skills are picked from World's list of them: kept in their order, twice over if asked, and gone when the skill is", async () => {
  const s = await start();
  try {
    await s.draw(model(false, true));
    const w = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id, at = w + "/holds";
    const add = async (json: object) => { const r = await s.t.call(at, s.gm, { method: "POST", json }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body; };
    const [arcana, stealth] = [await add({ in: "skills", is: "skill", values: { name: "Arcana" } }), await add({ in: "skills", is: "skill", values: { name: "Stealth" } })];
    const a = await add({ in: "characters", is: "pc", values: { name: "Annika", skills: [stealth.id, arcana.id, stealth.id] } });
    const now = async () => (await s.t.call(at, s.gm)).body.find((l: any) => l.key === "characters").things.find((t: any) => t.id === a.id);
    assert.deepEqual([a.values.skills, (await now()).values.skills], [[stealth.id, arcana.id, stealth.id], [stealth.id, arcana.id, stealth.id]]);
    const save = (values: object, ifMatch: number) => s.t.call(`${at}/${a.id}`, s.gm, { method: "PATCH", ifMatch, json: { values } });
    const next = await save({ skills: [arcana.id, stealth.id] }, a.revision);
    assert.deepEqual([next.status, next.body.values.skills, (await now()).values.skills], [200, [arcana.id, stealth.id], [arcana.id, stealth.id]]);
    const bad = await save({ skills: [a.id] }, next.body.revision);
    assert.deepEqual([bad.status, bad.body.message], [400, "Skills has something that isn't the world's to put there."]);
    // The list goes from World, then comes back: what was picked is there all along.
    await s.draw(model());
    const without = await save({ name: "Anni", skills: [arcana.id, stealth.id] }, next.body.revision);
    assert.equal(without.status, 200, JSON.stringify(without.body)); assert.deepEqual(without.body.values.skills, [arcana.id, stealth.id], "World having no list of them now takes nothing from anyone");
    await s.draw(model(false, true));
    assert.deepEqual((await now()).values.skills, [arcana.id, stealth.id]);
    assert.equal((await s.t.call(`${at}/${arcana.id}`, s.gm, { method: "DELETE", ifMatch: arcana.revision })).status, 204);
    assert.deepEqual((await now()).values.skills, [stealth.id]);
    assert.deepEqual([(await save({ skills: [] }, without.body.revision)).status, (await now()).values.skills], [200, null]);
  } finally { await s.t.app.close(); }
});

test("a Media field has something from the world's media, which can't be removed while it's there", async () => {
  const objects = memoryObjects(), s = await start(undefined, undefined, undefined, objects);
  try {
    const drawn = model(), MEDIA = { kind: "primitive", name: "Media" };
    drawn.cards.find((c: any) => c.id === "pc").rows.push(field("p-face", "portrait", "Media", MEDIA), field("p-more", "gallery", "List of Media", { kind: "list", of: MEDIA }));
    await s.draw(drawn);
    assert.deepEqual(s.problems().filter(Boolean), []);
    const w = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id, at = w + "/holds";
    const upload = async (name: string) => { const t = (await s.t.call(w + "/media/uploads", s.gm, { method: "POST", json: { name, contentType: "image/png", bytes: 4, use: "other" } })).body; objects.upload(t.url, new Uint8Array(4), "image/png"); return (await s.t.call(w + "/media", s.gm, { method: "POST", json: { assetId: t.assetId } })).body.id as string; };
    const face = await upload("Face.png"), hat = await upload("Hat.png");
    const made = await s.t.call(at, s.gm, { method: "POST", json: { in: "characters", is: "pc", values: { name: "Annika", portrait: face, gallery: [hat, face] } } });
    assert.equal(made.status, 201, JSON.stringify(made.body));
    const now = async () => (await s.t.call(at, s.gm)).body[0].things.map((t: any) => [t.name, t.values.portrait, t.values.gallery]);
    assert.deepEqual(await now(), [["Annika", face, [hat, face]]]);
    assert.equal((await s.t.call(w + "/start", s.gm, { method: "POST", json: {} })).body.problem, null, "World's rules still run");
    const bad = await s.t.call(at, s.gm, { method: "POST", json: { in: "characters", is: "pc", values: { portrait: made.body.id } } });
    assert.deepEqual([bad.status, bad.body.message], [400, "Portrait has something that isn't in Media."]);

    const kept = await s.t.call(`${w}/media/${hat}`, s.gm, { method: "DELETE" });
    assert.deepEqual([kept.status, kept.body.details.usedBy.map((u: any) => u.name)], [409, ["Annika"]]);
    const saved = await s.t.call(`${at}/${made.body.id}`, s.gm, { method: "PATCH", ifMatch: made.body.revision, json: { values: { name: "Annika", portrait: null, gallery: [face] } } });
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    assert.equal((await s.t.call(`${w}/media/${hat}`, s.gm, { method: "DELETE" })).status, 204);
    assert.deepEqual(await now(), [["Annika", null, [face]]]);
  } finally { await s.t.app.close(); }
});

/** A world on a system whose World has fields of its own and whose characters stand on a map. */
const furnished = async (objects = memoryObjects()) => {
  const s = await start(undefined, undefined, undefined, objects), drawn = model(false, true), card = (id: string) => drawn.cards.find((c: any) => c.id === id);
  card("world").rows.push(text("w-tale", "tale"), field("w-cover", "cover", "Media", { kind: "primitive", name: "Media" }), field("w-chief", "chief", "Character", { kind: "entity", id: "pc" }));
  card("pc").onMap = true;
  await s.draw(drawn);
  assert.deepEqual(s.problems().filter(Boolean), []);
  const w = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id;
  const call = (path: string, method = "GET", json?: object, ifMatch?: number) => s.t.call(w + path, s.gm, { method, ...(json && { json }), ...(ifMatch !== undefined && { ifMatch }) });
  const add = async (list: string, is: string, name: string) => { const r = await call("/holds", "POST", { in: list, is, values: { name } }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body; };
  return { s, w, call, add, objects };
};

test("World's own fields are filled in for the world, and its rules and its page have them", async () => {
  const { s, w, call, add, objects } = await furnished();
  try {
    const own = async () => (await call("/holds/own")).body.own, home = async () => Object.fromEntries((await call("/start", "POST", {})).body.world.values.map((v: any) => [v.name, v.words]));
    const first = await own();
    assert.deepEqual([first.of.name, first.of.blanks.map((b: any) => b.label), first.thing.revision, Object.values(first.thing.values)], ["World", ["Strength in all", "Tale", "Cover", "Chief"], 0, [0, null, null, null]]);
    const annika = await add("characters", "pc", "Annika"), [sum, tale, cover, chief] = first.of.blanks.map((b: any) => b.key);
    const t = (await call("/media/uploads", "POST", { name: "Coast.png", contentType: "image/png", bytes: 4, use: "other" })).body; objects.upload(t.url, new Uint8Array(4), "image/png");
    const pic = (await call("/media", "POST", { assetId: t.assetId })).body.id, values = { [sum]: 5, [tale]: "A cold year.", [cover]: pic, [chief]: annika.id };
    const saved = await call("/holds/own", "PUT", { values }, 0);
    assert.equal(saved.status, 200, JSON.stringify(saved.body));
    assert.deepEqual([(await own()).thing.values, (await own()).thing.revision], [values, saved.body.revision]);
    const h = await home();
    assert.deepEqual([h.Tale, h.Cover, h.Chief, h["Strength in all"]], ["A cold year.", "Coast.png", "Annika", "15"], "the rules add to what was filled in");
    assert.equal((await call(`/media/${pic}`, "DELETE")).status, 409, "the world has it as its cover");

    assert.equal((await call("/holds/own", "PUT", { values: { [tale]: "Mine" } }, 0)).status, 409, "someone saved since");
    for (const [v, why] of [[{ name: "Other" }, /no field called name/], [{ characters: [annika.id] }, /no field called characters/], [{ [sum]: "lots" }, /has to be a number/], [{ [chief]: pic }, /isn't the world's to put there/]] as const) {
      const r = await call("/holds/own", "PUT", { values: v }, saved.body.revision);
      assert.equal(r.status, 400, JSON.stringify(r.body)); assert.match(r.body.message, why);
    }
    assert.deepEqual((await call("/holds")).body.map((l: any) => l.things.length), [1, 0, 0, 0, 0], "World's own aren't in any of its lists");
    const again = await call("/holds/own", "PUT", { values: { ...values, [tale]: null, [cover]: null } }, saved.body.revision);
    assert.equal(again.status, 200);
    assert.equal((await call(`/holds/${annika.id}`, "DELETE", undefined, annika.revision)).status, 204);
    const last = await home();
    assert.deepEqual([(await own()).thing.values[chief], "Annika" === last.Chief, "A cold year." === last.Tale], [null, false, false], "one that's gone isn't the chief any more, and what was cleared is gone");
    const other = await s.t.token("email|someone", "someone@example.test");
    assert.ok([403, 404].includes((await s.t.call(w + "/holds/own", other)).status));
  } finally { await s.t.app.close(); }
});

test("what's in World's lists is placed on a map when it's a token, and comes off when it's removed", async () => {
  const { s, call, add } = await furnished();
  try {
    const annika = await add("characters", "pc", "Annika"), arcana = await add("skills", "skill", "Arcana");
    assert.deepEqual((await call("/holds")).body.map((l: any) => l.can.map((c: any) => c.onMap)), [[true], [false], [true, true], [false], [false, false, false]]);
    const inn = (await call("/locations", "POST", { fields: { name: "The inn", description: "", parent: null } })).body, level = (await call("/levels", "POST", { fields: { name: "Ground floor", location: inn.id }, place: null })).body.id;
    const place = (fields: object) => call("/placements", "POST", { fields: { level, at: { x: 10, y: 10 }, ...fields } });
    const put = await place({ thing: annika.id });
    assert.equal(put.status, 201, JSON.stringify(put.body));
    assert.deepEqual([put.body.fields.thing, put.body.fields.creature, put.body.of], [annika.id, null, "Annika"]);
    for (const [fields, why] of [[{ thing: arcana.id }, /doesn't have Skill on a map/], [{ thing: level }, /./], [{}, /choose one/], [{ thing: annika.id, creature: annika.id }, /./]] as const) {
      const r = await place(fields);
      assert.equal(r.status, 400, JSON.stringify(r.body)); assert.match(r.body.message, why);
    }
    const moved = await call(`/placements/${put.body.id}`, "PATCH", { fields: { at: { x: 20, y: 30 } } }, put.body.revision);
    assert.deepEqual([moved.status, moved.body.fields.at, moved.body.fields.thing], [200, { x: 20, y: 30 }, annika.id]);
    assert.deepEqual((await call("/holds")).body[0].things.map((t: any) => t.onMaps), [["The inn, Ground floor"]]);
    assert.equal((await call(`/holds/${annika.id}`, "DELETE", undefined, annika.revision)).status, 204);
    assert.deepEqual((await call(`/levels/${level}/placements`)).body, []);
  } finally { await s.t.app.close(); }
});

test("a discovery is attached to something in World's lists, which says the list it's in; World itself isn't one of them", async () => {
  const { s, call, add } = await furnished();
  try {
    const annika = await add("characters", "pc", "Annika"), arcana = await add("skills", "skill", "Arcana");
    assert.equal((await call("/holds/own", "PUT", { values: {} }, 0)).status, 200);
    const can = await call("/discoveries/attachable?kind=thing");
    assert.deepEqual(can.body.map((t: any) => [t.name, t.where]).sort(), [["Annika", "Characters"], ["Arcana", "Skills"]], JSON.stringify(can.body));
    const made = await call("/discoveries", "POST", { fields: { name: "Her scar", on: [{ kind: "thing", id: annika.id }] } });
    assert.equal(made.status, 201, JSON.stringify(made.body));
    assert.ok(JSON.stringify(made.body).includes("Annika"));
    assert.ok(arcana.id);
  } finally { await s.t.app.close(); }
});

test("a thing is made where it lives: in the world's own field, then in that thing's, all the way down, and removing one takes what's only in it", async () => {
  const s = await start();
  try {
    const drawn = withBuiltIns(diagram([entity("place", "Location", [text("p-name", "name"), { id: "p-in", group: "Relationships", name: "locations", ref: "place", type: "Location[]" }, field("p-map", "map", "Map", { kind: "entity", id: "plan" })]),
      entity("plan", "Map", [listOf("m-levels", "levels", "level", "Map Level")]), entity("level", "Map Level", [text("l-name", "name")])])) as any;
    // Some are relationships and the rest are fields: a world has things in either.
    drawn.cards.find((c: any) => c.app === "world").rows.push({ id: "w-loc", group: "Relationships", name: "location", ref: "place", type: "Location" });
    await s.draw(drawn);
    assert.deepEqual(s.problems().filter(Boolean), []);
    const w = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id, call = (path: string, method = "GET", json?: object, ifMatch?: number) => s.t.call(w + "/holds" + path, s.gm, { method, ...(json && { json }), ...(ifMatch !== undefined && { ifMatch }) });
    const put = async (thing: string | null, field: string, is: string, values: object, status = 201) => { const r = await call("", "POST", { in: { thing, field, under: null }, is, values }); assert.equal(r.status, status, JSON.stringify(r.body)); return r.body; };
    const root = await put(null, "location", "place", { name: "Sword Coast" }), town = await put(root.id, "locations", "place", { name: "Town" }), map = await put(root.id, "map", "plan", {}), street = await put(map.id, "levels", "level", { name: "Street" }), cellar = await put(map.id, "levels", "level", { name: "Cellar" });
    const loose = async () => (await call("/loose")).body, thing = async (id: string) => (await loose()).things.find((t: any) => t.id === id);
    assert.deepEqual([(await call("")).body.flatMap((l: any) => l.things), (await call("/own")).body.own.thing.values.location, (await thing(root.id)).values, (await thing(map.id)).values.levels], [[], root.id, { name: "Sword Coast", locations: [town.id], map: map.id, levels: null }, [street.id, cellar.id]]);
    assert.deepEqual([root.in, root.what, map.name], ["*", "Location", "Map"]);
    assert.equal((await s.t.call(w + "/start", s.gm, { method: "POST", json: {} })).body.world.values.find((v: any) => v.name === "Location").words, "Sword Coast");
    for (const [at, field, is, why] of [[null, "location", "place", /already has one/], [root.id, "locations", "level", /can't have one of those/], [root.id, "name", "place", /no such field/]] as const) assert.match((await put(at, field, is, {}, 400)).message, why);
    assert.equal((await loose()).things.length, 5, "what couldn't go there wasn't made");
    // One that exists already can be had by another too, and stays when the first goes.
    const town2 = await thing(town.id), its = await put(town.id, "map", "plan", {}), t2 = await thing(town.id), now = await thing(its.id);
    assert.ok(t2.revision > town2.revision);
    assert.equal((await call("/" + its.id, "PATCH", { values: { levels: [street.id] } }, now.revision)).status, 200);
    const m = await thing(map.id);
    assert.equal((await call("/" + map.id, "DELETE", undefined, m.revision)).status, 204);
    assert.deepEqual((await loose()).things.map((t: any) => t.name).sort(), ["Map", "Street", "Sword Coast", "Town"]);
    assert.equal((await thing(root.id)).values.map, null);
    assert.equal((await call("/" + root.id, "DELETE", undefined, (await thing(root.id)).revision)).status, 204);
    assert.deepEqual([(await loose()).things, (await call("/own")).body.own.thing.values.location], [[], null]);
  } finally { await s.t.app.close(); }
});

test("Location and Level are there without being drawn: a level is at one location, and is measured by more than nothing", async () => {
  const s = await start();
  try {
    const drawn = withBuiltIns(diagram([])) as any, card = (app: string) => drawn.cards.find((c: any) => c.app === app);
    card("world").rows.push({ id: "w-loc", group: "Relationships", name: "places", ref: card("location").id, type: "Location[]" }); card("location").rows.push(text("l-name", "name")); card("level").rows.push(text("v-name", "name"));
    await s.draw(drawn);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", [place, level] = [card("location").id, card("level").id];
    const make = (json: object) => s.t.call(at, s.gm, { method: "POST", json }), change = (t: any, values: object) => s.t.call(`${at}/${t.id}`, s.gm, { method: "PATCH", ifMatch: t.revision, json: { values } });
    const [town, fort] = [(await make({ in: "places", is: place, values: { name: "Town" } })).body, (await make({ in: "places", is: place, values: { name: "Fort" } })).body];
    const street = await make({ in: { thing: town.id, field: "levels", under: null }, is: level, values: { name: "Street", scale: 120 } });
    assert.equal(street.status, 201, JSON.stringify(street.body));
    const loose = (await s.t.call(at + "/loose", s.gm)).body;
    assert.deepEqual([loose.can.find((c: any) => c.id === level).blanks.map((b: any) => [b.label, b.type, b.place]), loose.can.find((c: any) => c.id === place).blanks.map((b: any) => [b.label, b.place])], [[["Picture", "media", "picture"], ["Scale", "number", "scale"], ["BackgroundColor", "color", "background"], ["IlluminationLevel", "number", undefined], ["Lights", "pick", "placed"], ["Structures", "pick", "placed"], ["Hazards", "pick", "placed"], ["Terrain", "pick", "placed"], ["Creatures", "pick", "placed"], ["Placements", "pick", "placed"], ["Name", "text", undefined]], [["Levels", "levels"], ["Name", undefined]]]);
    for (const [t, values, why] of [[fort, { name: "Fort", levels: [street.body.id] }, "Street is already a level of Town."], [street.body, { name: "Street", scale: 0 }, "Scale has to be more than 0."]] as const) {
      const r = await change(t, values);
      assert.deepEqual([r.status, r.body.message], [400, why]);
    }
    const now = (await s.t.call(at, s.gm)).body.flatMap((l: any) => l.things).find((t: any) => t.id === town.id);
    assert.equal((await change(now, { name: "Town", levels: [street.body.id, street.body.id] })).body.message, "Street is here twice.");
    // Taken out of one, it can go to another.
    assert.equal((await change(now, { name: "Town", levels: [] })).status, 200);
    assert.equal((await change(fort, { name: "Fort", levels: [street.body.id] })).status, 200);
  } finally { await s.t.app.close(); }
});

test("choosing a template makes a copy that says what it's from: neither changes the other, and it goes when it's taken out", async () => {
  const s = await start();
  try {
    const drawn = withBuiltIns(diagram([{ ...entity("item", "Item", [text("i-name", "name"), plain("i-worth", "worth")]), template: true } as never, { ...entity("beast", "Beast", [text("b-name", "name"), listOf("b-gear", "gear", "item", "Item")]), template: true } as never, { ...entity("hero", "Character", []), kindOf: "beast", template: false } as never, entity("den", "Den", [text("d-name", "name"), listOf("d-in", "beasts", "beast", "Beast")])])) as any;
    drawn.cards.find((c: any) => c.app === "world").rows.push(...[["bestiary", "beast", "Beast"], ["dens", "den", "Den"]].map(([name, ref, of]) => ({ id: "w-" + name, group: "Relationships", name, ref, type: of + "[]" })));
    await s.draw(drawn);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds";
    const make = async (json: object) => { const r = await s.t.call(at, s.gm, { method: "POST", json }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body; }, change = async (t: any, values: object) => { const r = await s.t.call(`${at}/${t.id}`, s.gm, { method: "PATCH", ifMatch: t.revision, json: { values } }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
    const loose = async () => (await s.t.call(at + "/loose", s.gm)).body.things as any[], listed = async () => (await s.t.call(at, s.gm)).body.filter((l: any) => !l.characters).map((l: any) => l.things.length);
    const sword = await make({ in: "items", is: "item", values: { name: "Sword", worth: 5 } });
    // What's written in a list with one in it has a copy too.
    const bones = await make({ in: "bestiary", is: "beast", values: { name: "Skeleton", gear: [sword.id] } });
    const [its] = await loose();
    assert.deepEqual([its.source, its.values, bones.values.gear, its.template, sword.source], [{ id: sword.id, name: "Sword" }, { name: "Sword", worth: 5, description: null, discoveries: null }, [its.id], true, undefined]);
    const den = await make({ in: "dens", is: "den", values: { name: "Crypt", beasts: [bones.id, bones.id] } });
    assert.deepEqual([new Set([...den.values.beasts, bones.id]).size, (await loose()).length, await listed()], [3, 5, [0, 1, 0, 1, 1]]);
    const all = await loose(), first = all.find((t) => t.id === den.values.beasts[0]);
    assert.deepEqual([first.source.name, all.find((t) => t.id === first.values.gear[0]).source.name], ["Skeleton", "Sword"]);
    await change(sword, { name: "Sword", worth: 9 });
    await change(all.find((t) => t.id === first.values.gear[0]), { name: "Captain's sword", worth: 50 });
    assert.deepEqual((await loose()).filter((t) => t.is === "item").map((t) => [t.name, t.values.worth]), [["Captain's sword", 50], ["Sword", 5], ["Sword", 5]]);
    // Saved again, it keeps its own; without one, that one and its sword are gone.
    const again = await change(den, { name: "Crypt", beasts: den.values.beasts });
    assert.deepEqual([again.values.beasts, (await loose()).length], [den.values.beasts, 5]);
    await change(again, { name: "Crypt", beasts: [den.values.beasts[1]] });
    assert.deepEqual((await loose()).map((t) => t.name).sort(), ["Skeleton", "Sword", "Sword"]);
    // A new one made there is that one's own, and isn't in the world's list. The template can go: its copies stay.
    const own = await make({ in: { thing: den.id, field: "beasts", under: null }, is: "beast", values: { name: "Ghoul" } });
    assert.deepEqual([own.in, own.source, await listed()], ["*", undefined, [0, 1, 0, 1, 1]]);
    assert.equal((await s.t.call(`${at}/${bones.id}`, s.gm, { method: "DELETE", ifMatch: bones.revision })).status, 204);
    assert.deepEqual((await loose()).filter((t) => t.is === "beast").map((t) => [t.name, t.source]), [["Ghoul", undefined], ["Skeleton", undefined]]);
    // A character is a kind of beast that says it isn't a template: chosen, it's the one, and it's still there when it's taken out.
    const who = await make({ in: "bestiary", is: "hero", values: { name: "Annika" } }), before = (await loose()).length, camp = await make({ in: "dens", is: "den", values: { name: "Camp", beasts: [who.id] } });
    assert.deepEqual([who.template, camp.values.beasts, (await loose()).length], [undefined, [who.id], before]);
    await change(camp, { name: "Camp", beasts: [] });
    assert.ok((await s.t.call(at, s.gm)).body.find((l: any) => l.key === "bestiary").things.some((t: any) => t.id === who.id));
    // One that can't be saved leaves no copies behind.
    const wolf = await make({ in: "bestiary", is: "beast", values: { name: "Wolf", gear: [sword.id] } }), n = (await loose()).length, late = await s.t.call(`${at}/${den.id}`, s.gm, { method: "PATCH", ifMatch: 1, json: { values: { name: "Crypt", beasts: [wolf.id, wolf.id] } } });
    assert.deepEqual([late.status, (await loose()).length], [409, n]);
  } finally { await s.t.app.close(); }
});

test("a level has what's placed on it: a copy at a spot, on one level, gone with its placement", async () => {
  const s = await start();
  try {
    const drawn = withBuiltIns(diagram([{ ...entity("item", "Item", [text("i-name", "name")]), template: true } as never, entity("clue", "Discovery", [text("c-name", "name")]),
      entity("spot", "Placement", [{ id: "p-thing", group: "Fields", name: "thing", type: "One of Item, Discovery", fieldType: { kind: "oneOf", of: ["item", "clue"] } } as never, { id: "p-at", group: "Fields", name: "position", type: "Position", fieldType: { kind: "primitive", name: "Position" } } as never])])) as any, card = (app: string) => drawn.cards.find((c: any) => c.app === app);
    const many = (id: string, name: string, ref: string, of: string) => ({ id, group: "Relationships", name, ref, type: of + "[]" }), level = card("level").id;
    card("world").rows.push(many("w-levels", "levels", level, "Level")); card("level").rows.push(text("v-name", "name"));
    await s.draw(drawn);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds";
    const make = (json: object) => s.t.call(at, s.gm, { method: "POST", json }), change = (t: any, values: object) => s.t.call(`${at}/${t.id}`, s.gm, { method: "PATCH", ifMatch: t.revision, json: { values } }), loose = async () => (await s.t.call(at + "/loose", s.gm)).body, levels = async () => (await s.t.call(at, s.gm)).body.find((l: any) => l.key === "levels");
    const chest = (await make({ in: "items", is: "item", values: { name: "Chest" } })).body, [street, yard] = [(await make({ in: "levels", is: level, values: { name: "Street" } })).body, (await make({ in: "levels", is: level, values: { name: "Yard" } })).body];
    const can = (await loose()).can;
    assert.deepEqual([can.find((c: any) => c.id === level).blanks.find((b: any) => b.key.includes("placements") || b.label === "Placements").place, can.find((c: any) => c.id === "spot").blanks.map((b: any) => b.type)], ["placed", ["pick", "position"]]);
    const placed = await make({ in: { thing: street.id, field: "placements", under: null }, is: "spot", values: { thing: chest.id, position: { x: 40, y: 12.5 } } });
    assert.equal(placed.status, 201, JSON.stringify(placed.body));
    const its = (await loose()).things.find((t: any) => t.is === "item");
    assert.deepEqual([placed.body.values, its.source.name], [{ thing: its.id, position: { x: 40, y: 12.5 } }, "Chest"]);
    // Moved, it's the same chest.
    const moved = await change(placed.body, { thing: its.id, position: { x: 0, y: 3 } });
    assert.deepEqual([moved.status, moved.body.values, (await loose()).things.length], [200, { thing: its.id, position: { x: 0, y: 3 } }, 2]);
    assert.equal((await change(moved.body, { thing: its.id, position: { x: "far", y: 3 } })).status, 400);
    const two = await change(yard, { name: "Yard", placements: [placed.body.id] });
    assert.deepEqual([two.status, two.body.message.endsWith("is already on Street.")], [400, true]);
    // Off the level, it's gone, with the chest that was only there. The one it was copied from isn't.
    const now = (await levels()).things.find((t: any) => t.id === street.id);
    assert.equal((await change(now, { name: "Street", placements: [] })).status, 200);
    assert.deepEqual([(await loose()).things, (await s.t.call(at, s.gm)).body.find((l: any) => l.key === "items").things.map((t: any) => t.name)], [[], ["Chest"]]);
    const again = (await make({ in: { thing: street.id, field: "placements", under: null }, is: "spot", values: { thing: chest.id, position: { x: 1, y: 1 } } })).body;
    assert.equal((await s.t.call(`${at}/${again.id}`, s.gm, { method: "DELETE", ifMatch: again.revision })).status, 204);
    assert.deepEqual([(await loose()).things, (await levels()).things.find((t: any) => t.id === street.id).values.placements], [[], []]);
  } finally { await s.t.app.close(); }
});

test("terrain is on a level where its area is, and starts in the shape and size its entity says", async () => {
  const s = await start();
  try {
    const drawn = withBuiltIns(diagram([entity("ground", "Terrain", [plain("g-area", "area", "Area"), plain("g-cost", "cost")]), { ...entity("bog", "Bog", []), kindOf: "ground", values: { "g-area/shape": "circle", "g-area/radius": 20, "g-area/width": -3, "g-area/odd": 1 } } as never])) as any, card = (app: string) => drawn.cards.find((c: any) => c.app === app), level = card("level").id;
    card("world").rows.push({ id: "w-levels", group: "Relationships", name: "levels", ref: level, type: "Level[]" }); card("level").rows.push(text("v-name", "name"));
    await s.draw(drawn);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", make = (json: object) => s.t.call(at, s.gm, { method: "POST", json }), loose = async () => (await s.t.call(at + "/loose", s.gm)).body;
    const can = (await loose()).can, blank = (is: string, key: string) => can.find((c: any) => c.id === is).blanks.find((b: any) => b.key === key);
    assert.deepEqual([blank(level, "terrain").place, blank("ground", "area").type, blank("ground", "area").starts, blank("bog", "area").starts], ["placed", "area", null, { shape: "circle", radius: 20, x: null, y: null, facing: 0 }]);
    const street = (await make({ in: "levels", is: level, values: { name: "Street" } })).body, into = { thing: street.id, field: "terrain", under: null }, area = { shape: "cone", length: 40, width: 10, x: 5, y: 6, facing: 90 };
    const put = await make({ in: into, is: "ground", values: { area } });
    assert.deepEqual([put.status, put.body.values], [201, { area, cost: null, name: null, blocks: { movement: false, vision: false, hearing: false, smell: false, light: false } }]);
    const wrong = await make({ in: into, is: "ground", values: { area: { ...area, length: -1 } } });
    assert.deepEqual([wrong.status, wrong.body.message], [400, "Area has to have a length of more than 0."]);
    const moved = await s.t.call(`${at}/${put.body.id}`, s.gm, { method: "PATCH", ifMatch: 1, json: { values: { area: { ...area, x: 50, facing: 45 } } } });
    assert.deepEqual([moved.status, moved.body.values.area.x, moved.body.values.area.facing, (await loose()).things.length], [200, 50, 45, 1]);
  } finally { await s.t.app.close(); }
});

test("a wall is on a level as the points it's drawn through, and a kind of structure goes where a structure does", async () => {
  const s = await start();
  try {
    const drawn = withBuiltIns(diagram([entity("made", "Map Structure", []), { ...entity("wall", "Wall", [plain("w-run", "run", "Line")]), kindOf: "made" } as never])) as any, card = (app: string) => drawn.cards.find((c: any) => c.app === app), level = card("level").id;
    card("world").rows.push({ id: "w-levels", group: "Relationships", name: "levels", ref: level, type: "Level[]" }); card("level").rows.push(text("v-name", "name"));
    await s.draw(drawn);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", make = (json: object) => s.t.call(at, s.gm, { method: "POST", json });
    const street = (await make({ in: "levels", is: level, values: { name: "Street" } })).body, into = { thing: street.id, field: "structures", under: null }, run = { points: [{ x: 0, y: 0 }, { x: 10, y: 0.5 }, { x: 10, y: 8 }] };
    const put = await make({ in: into, is: "wall", values: { run } }), can = (await s.t.call(at + "/loose", s.gm)).body.can;
    assert.deepEqual([put.status, put.body.values.run, can.find((c: any) => c.id === level).blanks.find((b: any) => b.key === "structures").place], [201, run, "placed"]);
    const short = await make({ in: into, is: "wall", values: { run: { points: run.points.slice(1, 2) } } });
    assert.deepEqual([short.status, short.body.message], [400, "Run has to have two points or more."]);
  } finally { await s.t.app.close(); }
});

test("a door drawn as a copy of a template has what that has and its own line, says what it's from, and is what says it's open", async () => {
  const s = await start();
  try {
    const drawn = withBuiltIns(diagram([{ ...entity("made", "Map Structure", [text("m-name", "name")]), template: true } as never, { ...entity("door", "Door", [plain("d-run", "run", "Line"), plain("d-open", "open", "Boolean"), listOf("d-keys", "keys", "made", "Map Structure")]), kindOf: "made" } as never])) as any, card = (app: string) => drawn.cards.find((c: any) => c.app === app), level = card("level").id;
    const many = (id: string, name: string, ref: string, of: string) => ({ id, group: "Relationships", name, ref, type: of + "[]" });
    card("world").rows.push(many("w-levels", "levels", level, "Level"), many("w-made", "structures", "made", "Map Structure")); card("level").rows.push(text("v-name", "name"));
    await s.draw(drawn);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", make = (json: object) => s.t.call(at, s.gm, { method: "POST", json }), loose = async () => (await s.t.call(at + "/loose", s.gm)).body, lists = async () => (await s.t.call(at, s.gm)).body as any[];
    assert.deepEqual((await loose()).can.find((c: any) => c.id === "door").blanks.map((b: any) => [b.key, b.type, b.opens]), [["name", "text", undefined], ["blocks", "yes-no", undefined], ["run", "line", undefined], ["open", "yes-no", true], ["keys", "pick", undefined], ["openable", "yes-no", undefined], ["locked", "yes-no", undefined]]);
    const key = (await make({ in: "structures", is: "made", values: { name: "Key" } })).body, iron = (await make({ in: "structures", is: "door", values: { name: "Iron door", open: true, keys: [key.id] } })).body, street = (await make({ in: "levels", is: level, values: { name: "Street" } })).body;
    const into = { thing: street.id, field: "structures", under: null }, run = { points: [{ x: 0, y: 0 }, { x: 5, y: 0 }] }, put = await make({ in: into, is: "door", from: iron.id, values: { run } });
    assert.deepEqual([put.status, put.body.source, put.body.values.name, put.body.values.open, put.body.values.run], [201, { id: iron.id, name: "Iron door" }, "Iron door", true, run]);
    assert.ok(![key.id, ...iron.values.keys].includes(put.body.values.keys[0]), "it has a key of its own");
    const has = async () => (await lists()).find((l) => l.key === "levels").things[0].values.structures, n = (await loose()).things.length;
    assert.deepEqual(await has(), [put.body.id]);
    // One that can't be made leaves nothing behind.
    for (const [json, why] of [[{ in: into, is: "door", from: iron.id, values: { run: { points: [] } } }, /two points/], [{ in: into, is: "door", from: key.id, values: { run } }, /isn't a template of one/], [{ in: "structures", is: "door", from: iron.id, values: {} }, /in a field/]] as const) { const r = await make(json); assert.equal(r.status, 400); assert.match(r.body.message, why); }
    assert.deepEqual([await has(), (await loose()).things.length], [[put.body.id], n]);
  } finally { await s.t.app.close(); }
});

test("structures, hazards and what they block are in every system: a hazard has effects that say what stops them, a light is stopped by what stops light, and each starts as it should", async () => {
  const s = await start();
  try {
    const d = withBuiltIns(diagram([])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app);
    card("blockingType").rows.push({ id: "v-magic", group: "Values", name: "magic", type: "" });
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "levels", ref: card("level").id, type: "Level[]" });
    await s.draw(d);
    assert.deepEqual(s.problems().filter(Boolean), []);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", can = (await s.t.call(at + "/loose", s.gm)).body.can as any[], blank = (name: string, key: string) => can.find((c) => c.name === name).blanks.find((b: any) => b.key === key);
    const all = ["movement", "vision", "hearing", "smell", "light", "magic"], yes = (name: string) => Object.entries(blank(name, "blocks").starts).filter(([, v]) => v).map(([k]) => k);
    assert.deepEqual([blank("Wall", "blocks").keys, yes("Wall"), yes("Window"), can.filter((c) => c.general).map((c) => c.name).sort()], [all, all.slice(0, 5), ["movement", "smell"], ["Effect", "Light Effect", "Map Structure"]]);
    assert.deepEqual(["openable", "open", "locked"].map((k) => [blank("Door", k).starts, blank("Window", k).starts]), [[true, false], [false, false], [false, false]]);
    // What's built on a level says which it is, and a door and a window which of theirs are read for being opened and locked.
    assert.deepEqual([can.filter((c) => c.structure).map((c) => [c.name, c.structure]).sort(), ["openable", "open", "locked"].map((k) => [blank("Door", k).shuts, blank("Window", k).shuts])], [[["Door", "door"], ["Level Transition", "levelTransition"], ["Wall", "wall"], ["Window", "window"]], [["openable", "openable"], [undefined, undefined], ["locked", "locked"]]]);
    const { keyed } = blank("Wall", "blocks");
    assert.deepEqual([blank("Hazard", "blockedBy"), blank("Hazard", "blocks"), blank("Hazard", "area").stoppedBy, blank("Light", "area").stoppedBy], [undefined, undefined, undefined, [`${keyed}/light`]]);
    assert.deepEqual([blank("Hazard", "effects").fx, blank("Hazard", "harmfulEffects").fx, blank("Visual Effect", "blockedBy").keyed], ["effects", "harmful", keyed]);
    assert.deepEqual(blank("Level", "structures").place + blank("Level", "hazards").place, "placedplaced");
    assert.deepEqual(can.filter((c) => c.danger).map((c) => [c.name, c.danger]).sort(), [["Hazard", "hazard"], ["Trigger", "trigger"]]);
  } finally { await s.t.app.close(); }
});

test("a trigger made in a hazard is that hazard's: a copy of the hazard has its own, and what sets it off goes when it does", async () => {
  const s = await start();
  try {
    const d = withBuiltIns(diagram([])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app);
    card("hazard").template = true;
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "levels", ref: card("level").id, type: "Level[]" }, { id: "w-h", group: "Relationships", name: "hazards", ref: card("hazard").id, type: "Hazard[]" });
    await s.draw(d);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", loose = async () => (await s.t.call(at + "/loose", s.gm)).body, can = (await loose()).can as any[], is = (danger: string) => can.find((c) => c.danger === danger).id;
    const make = async (json: object) => { const r = await s.t.call(at, s.gm, { method: "POST", json }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body; }, circle = (x: number) => ({ shape: "circle", radius: 5, x, y: 5, facing: 0 });
    const inn = await make({ in: "levels", is: can.find((c) => c.name === "Level").id, values: {} });
    const vent = await make({ in: "hazards", is: is("hazard"), values: { name: "Vent", area: circle(10) } }), wire = await make({ in: { thing: vent.id, field: "triggers", under: null }, is: is("trigger"), values: { name: "Wire", area: circle(20) } });
    const copy = await make({ in: { thing: inn.id, field: "hazards", under: null }, is: is("hazard"), from: vent.id, values: { area: circle(40) } });
    const triggers = async () => (await loose()).things.filter((t: any) => t.is === is("trigger")), all = await triggers();
    assert.equal(all.length, 2);
    assert.deepEqual([copy.values.name, copy.values.triggers.length, copy.values.triggers.includes(wire.id), all.map((t: any) => t.values.name)], ["Vent", 1, false, ["Wire", "Wire"]]);
    const level = (await s.t.call(at, s.gm)).body.find((l: any) => l.key === "levels").things[0];
    const r = await s.t.call(at + "/" + inn.id, s.gm, { method: "PATCH", ifMatch: level.revision, json: { values: { ...level.values, hazards: [] } } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual((await triggers()).map((t: any) => t.id), [wire.id]);
  } finally { await s.t.app.close(); }
});

test("a way to another level says which it's on, which it leads to and whether it goes both ways; levels that lead to each other are kept, started and taken away one at a time", async () => {
  const s = await start();
  try {
    const d = withBuiltIns(diagram([])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app), [level, stairs] = [card("level").id, card("levelTransition").id];
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "levels", ref: level, type: "Level[]" }); card("level").rows.push(text("v-name", "name"));
    await s.draw(d);
    const w = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id, call = (path: string, method = "GET", json?: object) => s.t.call(w + path, s.gm, { method, ...(json ? { json } : {}) }), loose = async () => (await call("/holds/loose")).body;
    assert.deepEqual((await loose()).can.find((c: any) => c.id === stairs).blanks.filter((b: any) => b.leads).map((b: any) => [b.key, b.type, b.leads, b.starts]), [["from", "pick", "from", null], ["to", "pick", "to", null], ["bidirectional", "yes-no", "both", true]]);
    const on = async (name: string) => (await call("/holds", "POST", { in: "levels", is: level, values: { name } })).body, levels = [await on("Street"), await on("Cellar"), await on("Attic"), await on("Crypt")], line = { points: [{ x: 1, y: 1 }, { x: 5, y: 1 }] };
    const ways: any[] = []; for (const a of levels) for (const b of levels) if (a !== b) { const r = await call("/holds", "POST", { in: { thing: a.id, field: "structures", under: null }, is: stairs, values: { line, from: a.id, to: b.id } }); assert.equal(r.status, 201); ways.push(r.body); }
    assert.deepEqual([ways[0].values.from, ways[0].values.to, ways[0].values.bidirectional], [levels[0].id, levels[1].id, true]);
    assert.equal((await call("/start", "POST", {})).body.problem, null);
    // A level goes with its own ways off it, and nothing of the others.
    const { revision } = (await call("/holds")).body.find((l: any) => l.key === "levels").things.find((x: any) => x.id === levels[1].id);
    assert.equal((await s.t.call(`${w}/holds/${levels[1].id}`, s.gm, { method: "DELETE", ifMatch: revision })).status, 204);
    const left = (await loose()).things.filter((x: any) => x.is === stairs);
    assert.deepEqual([left.length, left.find((x: any) => x.id === ways[0].id).values.to, (await call("/holds")).body.find((l: any) => l.key === "levels").things.length], [9, null, 3]);
  } finally { await s.t.app.close(); }
});

test("a color is kept as text like #ffd27f, so a Text field made one keeps it; what a field says about light has its own range", async () => {
  const s = await start();
  try {
    const drawn = (dye: string) => { const d = withBuiltIns(diagram([entity("lamp", "Light", [plain("l-area", "area", "Area"), plain("l-dye", "dye", dye), plain("l-fall", "fall off", "Number"), plain("l-color", "color", "Color")])])) as any; d.cards.find((c: any) => c.id === "lamp").values = { "l-color": "#ff0000" }; d.cards.find((c: any) => c.app === "world").rows.push({ id: "w-l", group: "Relationships", name: "lamps", ref: "lamp", type: "Lamp[]" }); return d; };
    await s.draw(drawn("Text"));
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", all = async () => (await s.t.call(at, s.gm)).body.find((l: any) => l.key === "lamps"), make = (values: object) => s.t.call(at, s.gm, { method: "POST", json: { in: "lamps", is: "lamp", values } });
    const a = await make({ dye: "#ffd27f" }), b = await make({ dye: "sort of red" });
    assert.deepEqual([a.status, b.status], [201, 201]);
    assert.deepEqual((await all()).can[0].blanks.map((x: any) => [x.key, x.type, x.light, x.starts]).slice(1), [["dye", "text", undefined, null], ["fallOff", "number", "fades", null], ["color", "color", "color", "#ff0000"], ["name", "text", undefined, null], ["on", "yes-no", "on", null], ["effects", "pick", undefined, null]]);
    await s.draw(drawn("Color"));
    assert.deepEqual((await all()).things.map((x: any) => x.values.dye), ["#ffd27f", null]);
    for (const [values, why] of [[{ color: "red" }, /color, like #ffd27f/], [{ fallOff: 25 }, /from 0 to 24/], [{ fallOff: -1 }, /from 0 to 24/]] as const) { const r = await make(values); assert.equal(r.status, 400); assert.match(r.body.message, why); }
    assert.equal((await make({ color: "#00FF7f", fallOff: 24 })).status, 201);
  } finally { await s.t.app.close(); }
});

test("a light keeps its falloff when the field the app had to number gets its name back", async () => {
  const s = await start();
  try {
    const d = withBuiltIns(diagram([entity("lamp", "Light", [plain("l-area", "area", "Area"), plain("l-fall", "fallOff", "Text")])])) as any, light = d.cards.find((c: any) => c.id === "lamp");
    d.cards.find((c: any) => c.app === "world").rows.push({ id: "w-l", group: "Relationships", name: "lamps", ref: "lamp", type: "Lamp[]" });
    await s.draw(d);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", lamps = async () => (await s.t.call(at, s.gm)).body.find((l: any) => l.key === "lamps"), fades = async () => { const l = await lamps(); return l.things[0]?.values[l.can[0].blanks.find((x: any) => x.light === "fades").key]; };
    const key = (await lamps()).can[0].blanks.find((x: any) => x.light === "fades").key;
    assert.equal((await s.t.call(at, s.gm, { method: "POST", json: { in: "lamps", is: "lamp", values: { [key]: 7 } } })).status, 201);
    assert.equal(await fades(), 7);
    light.rows = light.rows.filter((r: any) => r.id !== "l-fall");
    await s.draw(d);
    const now = await s.t.call("/systems/" + s.sys.id, s.gm);
    assert.deepEqual(now.body.diagram.cards.find((c: any) => c.id === "lamp").rows.filter((r: any) => /fall/i.test(r.name)).map((r: any) => r.name), ["fallOff"]);
    assert.equal(await fades(), 7);
  } finally { await s.t.app.close(); }
});

test("an effect on a light is one of the kinds every system has, or a kind of one, each with its own fields; its numbers have their range", async () => {
  const s = await start();
  try {
    const d = withBuiltIns(diagram([{ ...entity("candle", "Candle", [text("c-n", "name")]), kindOf: "app-flicker" } as never])) as any;
    d.cards.find((c: any) => c.app === "world").rows.push({ id: "w-e", group: "Relationships", name: "flames", ref: "app-lightEffect", type: "Light Effect[]" });
    await s.draw(d);
    assert.deepEqual(s.problems().filter(Boolean), []);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", list = (await s.t.call(at, s.gm)).body.find((l: any) => l.key === "flames"), make = (is: string, values: object) => s.t.call(at, s.gm, { method: "POST", json: { in: "flames", is, values } });
    assert.deepEqual(Object.fromEntries(list.can.map((c: any) => [c.name, [c.does, ...c.blanks.map((b: any) => b.key)]])), { "Light Effect": [undefined, "speed", "steady"], Flicker: ["dims", "speed", "steady", "strength"], "Color Change": ["color", "speed", "steady", "colors", "duration"], Toggle: ["off", "speed", "steady", "duration"], "Range Change": ["reach", "speed", "steady", "strength"], "Falloff Change": ["fades", "speed", "steady", "strength"], Candle: ["dims", "speed", "steady", "strength", "name"] });
    assert.equal((await make("app-colorChange", { speed: 20, colors: ["#ff0000", "#00ff00"] })).status, 201);
    assert.equal((await make("candle", { strength: 1, name: "Wick" })).status, 201);
    for (const [is, values] of [["candle", { speed: 21 }], ["app-colorChange", { colors: ["#ff0000", "blue"] }], ["app-flicker", { colors: ["#ff0000"] }]] as const) assert.equal((await make(is, values)).status, 400);
  } finally { await s.t.app.close(); }
});

test("a campaign has its own copy of what the world's version holds: what it changes, adds or takes away is only there, and the world's own changes come when it's updated", async () => {
  const s = await start();
  try {
    const d = withBuiltIns(diagram([])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app), level = card("level").id, [stairs, light] = [card("wall").id, card("light").id];
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "levels", ref: level, type: "Level[]" }, text("w-motto", "motto")); card("level").rows.push(text("v-name", "name"));
    await s.draw(d);
    const w = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id, ok = async (path: string, method = "GET", json?: object, ifMatch?: number) => { const r = await s.t.call(w + path, s.gm, { method, ...(json ? { json } : {}), ...(ifMatch === undefined ? {} : { ifMatch }) }); assert.ok(r.status < 300, `${method} ${path}: ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
    const line = (y: number) => ({ points: [{ x: 1, y }, { x: 5, y }] }), wall = (at: string, thing: string, y: number) => ok(at + "/holds", "POST", { in: { thing, field: "structures", under: null }, is: stairs, values: { line: line(y) } });
    const street = await ok("/holds", "POST", { in: "levels", is: level, values: { name: "Street" } }), bridge = await wall("", street.id, 1), post = await wall("", street.id, 2);
    await ok("/holds/own", "PUT", { values: { motto: "Onward" } }, 0);
    const before = await ok("/campaigns", "POST", { name: "Too early" }), names = async (at: string) => (await ok(at + "/holds")).find((l: any) => l.key === "levels").things.map((x: any) => [x.name, x.values.structures]);
    assert.deepEqual(await names("/campaigns/" + before.id), [], "there's nothing to have a copy of until the world is published");
    await ok("/versions", "POST", {});
    const [a, b] = [await ok("/campaigns", "POST", { name: "A" }), await ok("/campaigns", "POST", { name: "B" })].map((c) => "/campaigns/" + c.id) as [string, string], all = [bridge.id, post.id];
    assert.deepEqual([await names(a), await names(b)], [[["Street", all]], [["Street", all]]]);

    // The bridge moves, the post goes, a wall and a light are put there, and the world's own words change: in A.
    const find = async (at: string, id: string) => [...(await ok(at + "/holds")).flatMap((l: any) => l.things), ...(await ok(at + "/holds/loose")).things].find((x: any) => x.id === id);
    const moved = await ok(`${a}/holds/${bridge.id}`, "PATCH", { values: { ...bridge.values, line: line(30) } }, (await find(a, bridge.id)).revision);
    assert.deepEqual([moved.id, moved.values.line], [bridge.id, line(30)]);
    const added = await wall(a, street.id, 4), lamp = await ok(a + "/holds", "POST", { in: { thing: street.id, field: "lights", under: null }, is: light, values: { color: "#ff0000" } });
    await ok(`${a}/holds/${post.id}`, "DELETE", undefined, (await find(a, post.id)).revision);
    await ok(a + "/holds/own", "PUT", { values: { motto: "Run" } }, (await ok(a + "/holds/own")).own.thing.revision);
    const motto = async (at: string) => [(await ok(at + "/holds/own")).own.thing.values.motto, (await ok(at + "/start", "POST", {})).world.values.find((v: any) => v.name === "Motto").words];
    assert.deepEqual([await names(a), (await find(a, street.id)).values.lights, await motto(a)], [[["Street", [bridge.id, added.id]]], [lamp.id], ["Run", "Run"]]);
    for (const at of ["", b]) assert.deepEqual([await names(at), (await find(at, bridge.id)).values.line, (await find(at, street.id)).values.lights, await motto(at), await find(at, added.id)], [[["Street", all]], line(1), null, ["Onward", "Onward"], undefined], at || "the world");

    // The world gets another wall on the same level and a new level. Each campaign has them once it's updated, and A keeps what it did.
    const now = await wall("", street.id, 9); await ok("/holds", "POST", { in: "levels", is: level, values: { name: "Attic" } }); await ok("/versions", "POST", {});
    assert.deepEqual([await names(a), await names(b)], [[["Street", [bridge.id, added.id]]], [["Street", all]]]);
    await ok(a + "/rebase", "POST", { to: 2 });
    const [attic, both] = await names(a);
    assert.deepEqual([attic, both[0], [...both[1]].sort(), (await find(a, bridge.id)).values.line], [["Attic", null], "Street", [bridge.id, added.id, now.id].sort(), line(30)]);
  } finally { await s.t.app.close(); }
});

test("a campaign's GM fills in what the system's Campaign has: its lists, its own fields, and what's made in one of them; the world and its other campaigns have none of it", async () => {
  const s = await start();
  try {
    const d = withBuiltIns(diagram([])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app), place = card("location").id, npc = card("character").id;
    card("location").rows.push(text("l-name", "name"));
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "location", ref: place, type: "Location" });
    card("campaign").rows.push({ id: "c-s", group: "Relationships", name: "startingLocation", ref: place, type: "Location" }, text("c-t", "tagline"));
    await s.draw(d);
    const w = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id, send = (path: string, method = "GET", json?: object, ifMatch?: number) => s.t.call(w + path, s.gm, { method, ...(json ? { json } : {}), ...(ifMatch === undefined ? {} : { ifMatch }) });
    const ok = async (...a: Parameters<typeof send>) => { const r = await send(...a); assert.ok(r.status < 300, `${a[1] ?? "GET"} ${a[0]}: ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
    const port = await ok("/holds", "POST", { in: { thing: null, field: "location", under: null }, is: place, values: { name: "Waterdeep" } });
    await ok("/versions", "POST", {});
    const [a, b] = [await ok("/campaigns", "POST", { name: "A" }), await ok("/campaigns", "POST", { name: "B" })].map((c) => "/campaigns/" + c.id) as [string, string];
    const keys = async (at: string) => (await ok(at + "/holds")).map((l: any) => [l.key, l.label, l.characters]);
    assert.deepEqual([await keys(a), await keys("")], [[["campaign:characters", "Characters", true], ["characters", "Characters", true], ["creatures", "Creatures", undefined], ["items", "Items", undefined], ["effects", "Effects", undefined]], [["characters", "Characters", true], ["creatures", "Creatures", undefined], ["items", "Items", undefined], ["effects", "Effects", undefined]]]);
    const vex = await ok(a + "/holds", "POST", { in: "campaign:characters", is: npc, values: { name: "Vex" } });
    assert.equal((await send("/holds", "POST", { in: "campaign:characters", is: npc, values: {} })).status, 400, "the world itself has no such list");

    // It starts where the world already is; then somewhere made for it, that only it has.
    const own = async (at: string) => (await ok(at + "/holds/own")).campaign;
    assert.deepEqual([(await own(a)).of.blanks.filter((x: any) => !x.party).map((x: any) => x.key), (await own(a)).thing.revision, await own("")], [["startingLocation", "tagline"], 0, null]);
    const saved = await ok(a + "/holds/own/campaign", "PUT", { values: { startingLocation: port.id, tagline: "Under the city" } }, 0);
    assert.equal((await send(a + "/holds", "POST", { in: { thing: "campaign", field: "startingLocation", under: null }, is: place, values: { name: "Cellar" } })).status, 400, "it has one already");
    await ok(a + "/holds/own/campaign", "PUT", { values: { startingLocation: null } }, saved.revision);
    const cellar = await ok(a + "/holds", "POST", { in: { thing: "campaign", field: "startingLocation", under: null }, is: place, values: { name: "Cellar" } });
    assert.deepEqual((({ startingLocation, tagline }) => ({ startingLocation, tagline }))((await own(a)).thing.values), { startingLocation: cellar.id, tagline: "Under the city" });
    const says = async (at: string) => (await ok(at + "/start", "POST", {})).campaign?.values.map((v: any) => [v.name, v.words]);
    assert.deepEqual(await says(a), [["World", "Faerun"], ["Starting level", "nothing"], ["Starting area", "nothing"], ["Characters", "Vex"], ["StartingLocation", "Cellar"], ["Tagline", "Under the city"]]);
    assert.deepEqual([(await ok(b + "/holds"))[0].things, Object.values((await own(b)).thing.values), await says("")], [[], [null, null, null, null], undefined]);
    for (const [at, path] of [["", "/holds/own/campaign"]] as const) assert.equal((await send(at + path, "PUT", { values: {} }, 0)).status, 404);
    assert.deepEqual((await ok(a + "/holds/loose")).things.map((x: any) => x.name).sort(), ["Cellar", "Waterdeep"]);

    // It's published with the campaign, and stays when the world's next version comes in.
    await ok("/holds/own", "PUT", { values: { location: port.id } }, (await ok("/holds/own")).own.thing.revision); await ok("/versions", "POST", {}); await ok(a + "/rebase", "POST", { to: 2 }); await ok(a + "/versions", "POST", {});
    assert.deepEqual([(await ok(a + "/holds"))[0].things.map((x: any) => x.id), (await own(a)).thing.values.startingLocation], [[vex.id], cellar.id]);
  } finally { await s.t.app.close(); }
});

test("a campaign's party starts on one of the world's levels, in an area that's the campaign's; it goes when the party starts on another", async () => {
  const s = await start();
  try {
    const d = withBuiltIns(diagram([])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app), place = card("location").id, level = card("level").id;
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "location", ref: place, type: "Location" });
    card("level").rows.push(text("v-name", "name"));
    await s.draw(d);
    const w = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id, ok = async (path: string, method = "GET", json?: object, ifMatch?: number) => { const r = await s.t.call(w + path, s.gm, { method, ...(json ? { json } : {}), ...(ifMatch === undefined ? {} : { ifMatch }) }); assert.ok(r.status < 300, `${method} ${path}: ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
    const levels = (await ok("/holds/loose")).can.find((c: any) => c.id === place).blanks.find((b: any) => b.place === "levels").key, port = await ok("/holds", "POST", { in: { thing: null, field: "location", under: null }, is: place, values: {} });
    const [street, cellar] = [await ok("/holds", "POST", { in: { thing: port.id, field: levels, under: null }, is: level, values: { name: "Street" } }), await ok("/holds", "POST", { in: { thing: port.id, field: levels, under: null }, is: level, values: { name: "Cellar" } })];
    await ok("/versions", "POST", {});
    const [a, b] = [await ok("/campaigns", "POST", { name: "A" }), await ok("/campaigns", "POST", { name: "B" })].map((c) => "/campaigns/" + c.id) as [string, string], own = async (at: string) => (await ok(at + "/holds/own")).campaign;
    const [at, where] = (await own(a)).of.blanks.filter((x: any) => x.party).map((x: any) => x.key) as [string, string], box = { shape: "rectangle", length: 20, width: 10, x: 30, y: 40, facing: 0 };
    const one = await ok(a + "/holds/own/campaign", "PUT", { values: { [at]: street.id, [where]: box } }, 0);
    assert.deepEqual([(await own(a)).thing.values, (await own(b)).thing.values, await own("")], [{ [at]: street.id, [where]: box }, { [at]: null, [where]: null }, null]);
    const two = await ok(a + "/holds/own/campaign", "PUT", { values: { [at]: cellar.id, [where]: box } }, one.revision);
    assert.deepEqual(two.values, { [at]: cellar.id, [where]: null });
    // Its location goes with its levels, though the party started on one.
    const here = (await ok(a + "/holds/loose")).things.find((x: any) => x.id === port.id);
    await ok(a + "/holds/" + port.id, "DELETE", undefined, here.revision);
    assert.deepEqual([(await ok(a + "/holds/loose")).things, (await own(a)).thing.values[at], (await ok(b + "/holds/loose")).things.length], [[], null, 3]);
  } finally { await s.t.app.close(); }
});

test("a level measured anew keeps what's drawn on it where it is on the picture, in the world and in a campaign that starts there; a light reaches as far as it did", async () => {
  const s = await start();
  try {
    const d = withBuiltIns(diagram([])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app);
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "levels", ref: card("level").id, type: "Level[]" }); card("level").rows.push(text("v-name", "name"));
    await s.draw(d);
    const w = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id, ok = async (path: string, method = "GET", json?: object, ifMatch?: number) => { const r = await s.t.call(w + path, s.gm, { method, ...(json ? { json } : {}), ...(ifMatch === undefined ? {} : { ifMatch }) }); assert.ok(r.status < 300, `${method} ${path}: ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
    const can = (await ok("/holds/loose")).can as any[], named = (n: string) => can.find((c) => c.name === n), key = (n: string, is: (b: any) => boolean) => named(n).blanks.find(is).key, circle = (x: number) => ({ shape: "circle", radius: 5, x, y: 6, facing: 0 });
    const scale = key("Level", (b) => b.place === "scale"), inn = await ok("/holds", "POST", { in: "levels", is: named("Level").id, values: { name: "Inn", [scale]: 60 } }), all = async (at = "") => new Map<string, any>([...(await ok(at + "/holds/loose")).things, ...(await ok(at + "/holds")).flatMap((l: any) => l.things)].map((t: any) => [t.id, t]));
    const put = (kind: string, values: object, thing = inn.id) => { const field = [...named("Level").blanks, ...named("Hazard").blanks].find((b: any) => b.of.includes(named(kind).id) && !b.leads)!.key; return ok("/holds", "POST", { in: { thing, field, under: null }, is: named(kind).id, values }); };
    const line = key("Wall", (b) => b.type === "line"), wall = await put("Wall", { [line]: { points: [{ x: 1, y: 2 }, { x: 10, y: 2 }] } }), light = await put("Light", { area: circle(10) }), ground = await put("Terrain", { area: circle(20) }), vent = await put("Hazard", { area: circle(30) }), wire = await put("Trigger", { area: circle(40) }, vent.id);
    const other = await ok("/holds", "POST", { in: "levels", is: named("Level").id, values: { name: "Cellar", [scale]: 60 } }), far = await put("Wall", { [line]: { points: [{ x: 1, y: 2 }, { x: 10, y: 2 }] } }, other.id);
    await ok("/versions", "POST", {});
    const c = "/campaigns/" + (await ok("/campaigns", "POST", { name: "A" })).id, party = (await ok(c + "/holds/own")).campaign.of.blanks.filter((x: any) => x.party).map((x: any) => x.key) as [string, string];
    await ok(c + "/holds/own/campaign", "PUT", { values: { [party[0]]: inn.id, [party[1]]: circle(50) } }, 0);
    const now = (await all()).get(inn.id), r = await ok(`/holds/${inn.id}/scale`, "PUT", { across: 120 }, now.revision), is = await all(), area = (t: any) => { const { x, y, radius } = is.get(t.id).values.area; return [x, y, radius]; };
    assert.deepEqual([is.get(wall.id).values[line].points, area(light), area(ground), area(vent), area(wire), is.get(inn.id).values[scale]], [[{ x: 2, y: 4 }, { x: 20, y: 4 }], [20, 12, 5], [40, 12, 10], [60, 12, 10], [80, 12, 10], 120]);
    assert.deepEqual([r.at(-1).id, r.map((t: any) => t.id).sort(), r.every((t: any) => t.revision === is.get(t.id).revision)], [inn.id, [wall, light, ground, vent, wire, inn].map((t) => t.id).sort(), true]);
    assert.deepEqual(is.get(far.id).values[line].points[1], { x: 10, y: 2 });
    // The campaign's own copy is as it was until its GM measures that.
    const theirs = await all(c), again = await ok(`${c}/holds/${inn.id}/scale`, "PUT", { across: 30 }, theirs.get(inn.id).revision);
    assert.deepEqual([theirs.get(wall.id).values[line].points[1], (await all(c)).get(wall.id).values[line].points[1], (await all()).get(wall.id).values[line].points[1]], [{ x: 10, y: 2 }, { x: 5, y: 1 }, { x: 20, y: 4 }]);
    const start = (await ok(c + "/holds/own")).campaign.thing.values[party[1]];
    assert.deepEqual([start.x, start.y, start.radius, again.length], [25, 3, 2.5, 7]);
    // Someone else changed the level meanwhile, or it's no distance: nothing is changed.
    for (const [across, ifMatch, status] of [[90, now.revision, 409], [0, is.get(inn.id).revision, 400]] as const) assert.equal((await s.t.call(`${w}/holds/${inn.id}/scale`, s.gm, { method: "PUT", json: { across }, ifMatch })).status, status);
    assert.equal((await s.t.call(`${w}/holds/${wall.id}/scale`, s.gm, { method: "PUT", json: { across: 5 }, ifMatch: 1 })).status, 404);
    assert.deepEqual(await all(), is);
  } finally { await s.t.app.close(); }
});

test("a creature is put on a level by its token, as a copy with a number; a character is only ever in one place, and is still in its list when it's taken off", async () => {
  const s = await start();
  try {
    const d = withBuiltIns(diagram([])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app);
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "levels", ref: card("level").id, type: "Level[]" }); card("level").rows.push(text("v-name", "name"));
    await s.draw(d);
    const w = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id, send = (path: string, method = "GET", json?: object, ifMatch?: number) => s.t.call(w + path, s.gm, { method, ...(json ? { json } : {}), ...(ifMatch === undefined ? {} : { ifMatch }) });
    const ok = async (...a: Parameters<typeof send>) => { const r = await send(...a); assert.ok(r.status < 300, `${a[1] ?? "GET"} ${a[0]}: ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
    const all = async (at = "") => new Map<string, any>([...(await ok(at + "/holds/loose")).things, ...(await ok(at + "/holds")).flatMap((l: any) => l.things)].map((t: any) => [t.id, t])), id = (app: string) => card(app).id;
    const inn = await ok("/holds", "POST", { in: "levels", is: id("level"), values: { name: "Inn", scale: 60 } }), attic = await ok("/holds", "POST", { in: "levels", is: id("level"), values: { name: "Attic", scale: 30 } });
    const bandit = await ok("/holds", "POST", { in: "creatures", is: id("creature"), values: { name: "Bandit" } }), mara = await ok("/holds", "POST", { in: "characters", is: id("character"), values: { name: "Mara" } });
    assert.equal(mara.values.controlledBy, "game master");
    const on = (thing: string, level: any, x: number, at = "") => ok(`${at}/holds/${thing}/on`, "PUT", { on: level && { level: { id: level.id, field: "creatures" }, at: { x, y: 5 } } });
    // Each time it's put down there's another, with a token of its own.
    const [a, b, c] = [await on(bandit.id, inn, 1), await on(bandit.id, inn, 2), await on(bandit.id, attic, 3)];
    assert.deepEqual([a, b, c].map((r) => [r.thing.name, r.thing.source.id, r.token.values.position.x, r.level.values.creatures.at(-1) === r.thing.id, r.left]), [["Bandit", bandit.id, 1, true, null], ["Bandit 2", bandit.id, 2, true, null], ["Bandit", bandit.id, 3, true, null]]);
    assert.equal(new Set([a, b, c].flatMap((r) => [r.thing.id, r.token.id])).size, 6);
    // One that's there moves; the one it was copied from is nowhere.
    const moved = await on(a.thing.id, inn, 9);
    assert.deepEqual([moved.thing.id, moved.token.id, moved.token.values.position, moved.level.values.creatures], [a.thing.id, a.token.id, { x: 9, y: 5 }, [a.thing.id, b.thing.id]]);
    assert.equal((await all()).get(bandit.id).values.token, null);
    // A character goes where it's put, off the level it was on.
    await on(mara.id, inn, 4);
    const up = await on(mara.id, attic, 6);
    assert.deepEqual([up.thing.id, up.thing.in, up.token.values.position.x, up.level.id, up.level.values.creatures, up.left.id, up.left.values.creatures], [mara.id, "characters", 6, attic.id, [c.thing.id, mara.id], inn.id, [a.thing.id, b.thing.id]]);
    // Measured anew, they stay where they are on the picture.
    await ok(`/holds/${attic.id}/scale`, "PUT", { across: 60 }, up.level.revision);
    assert.deepEqual((await all()).get(up.token.id).values.position, { x: 12, y: 10 });
    // In a campaign it's the campaign's alone, with a character of its own.
    await ok("/versions", "POST", {});
    const camp = "/campaigns/" + (await ok("/campaigns", "POST", { name: "A" })).id, ilse = await ok(camp + "/holds", "POST", { in: "campaign:characters", is: id("character"), values: { name: "Ilse", controlledBy: "player" } });
    await on(ilse.id, inn, 7, camp); await on(mara.id, inn, 8, camp);
    const [theirs, ours] = [await all(camp), await all()], there = (m: Map<string, any>, l: any) => m.get(l.id).values.creatures.map((x: string) => m.get(x).name).sort();
    assert.deepEqual([there(theirs, inn), there(theirs, attic), there(ours, inn), there(ours, attic)], [["Bandit", "Bandit 2", "Ilse", "Mara"], ["Bandit"], ["Bandit", "Bandit 2"], ["Bandit", "Mara"]]);
    assert.deepEqual([theirs.get(up.token.id).values.position.x, ours.get(up.token.id).values.position.x], [8, 12]);
    // Taken off: the copy is gone with its token, and the character isn't.
    const before = await all();
    await on(b.thing.id, null, 0); const gone = await on(mara.id, null, 0), after = await all();
    assert.deepEqual([[...before.keys()].filter((x) => !after.has(x)).sort(), gone.token.values.position, after.get(attic.id).values.creatures, (await on(mara.id, null, 0)).level], [[b.thing.id, b.token.id].sort(), null, [c.thing.id], null]);
    // What can't be: a copy from another level, somewhere that isn't a level, and something without a token. Nothing changes.
    for (const [thing, level, field] of [[a.thing.id, attic.id, "creatures"], [mara.id, inn.id, "lights"], [mara.id, bandit.id, "creatures"], [inn.id, attic.id, "creatures"]] as const) assert.equal((await send(`/holds/${thing}/on`, "PUT", { on: { level: { id: level, field }, at: { x: 1, y: 1 } } })).status, 400);
    assert.deepEqual(await all(), after);
  } finally { await s.t.app.close(); }
});

test("something to find is put on a level all at once: an item as a copy with a number, loot and a discovery made there, each with what's said about it", async () => {
  const s = await start();
  try {
    const d = withBuiltIns(diagram([])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app);
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "levels", ref: card("level").id, type: "Level[]" }); card("level").rows.push(text("v-name", "name"));
    await s.draw(d);
    const w = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id, send = (path: string, method = "GET", json?: object, ifMatch?: number) => s.t.call(w + path, s.gm, { method, ...(json ? { json } : {}), ...(ifMatch === undefined ? {} : { ifMatch }) });
    const ok = async (...a: Parameters<typeof send>) => { const r = await send(...a); assert.ok(r.status < 300, `${a[1] ?? "GET"} ${a[0]}: ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
    const all = async (at = "") => new Map<string, any>([...(await ok(at + "/holds/loose")).things, ...(await ok(at + "/holds")).flatMap((l: any) => l.things)].map((t: any) => [t.id, t])), id = (app: string) => card(app).id;
    const inn = await ok("/holds", "POST", { in: "levels", is: id("level"), values: { name: "Inn", scale: 60 } }), sword = await ok("/holds", "POST", { in: "items", is: id("item"), values: { name: "Shortsword" } });
    const words = await ok("/holds", "POST", { in: { thing: sword.id, field: "description", under: null }, is: id("disclosedDescription"), values: { public: "A plain blade." } });
    const put = (what: object, x: number, at = "", level = inn.id) => ok(`${at}/holds/${level}/placements`, "POST", { ...what, at: { x, y: 5 } });
    // An item is copied with what's said about it; what the world has stays as it is.
    const [a, b] = [await put({ from: sword.id }, 1), await put({ from: sword.id }, 2)];
    assert.deepEqual([a, b].map((r) => [r.thing.name, r.thing.source.id, r.placement.values.thing === r.thing.id, r.placement.values.position, r.parts.map((p: any) => [p.id === words.id, p.id === r.thing.values.description, p.values.public])]), [["Shortsword", sword.id, true, { x: 1, y: 5 }, [[false, true, "A plain blade."]]], ["Shortsword 2", sword.id, true, { x: 2, y: 5 }, [[false, true, "A plain blade."]]]]);
    // The others are made there.
    const c = await put({ is: id("discovery") }, 3), l = await put({ is: id("loot") }, 4);
    assert.deepEqual([c, l].map((r) => [r.thing.in, r.thing.values, r.parts]), [["*", { name: null, description: null, grants: null, trigger: null, revealedWhen: null, revealedTo: "party", cues: null }, []], ["*", { value: null, type: null, description: null }, []]]);
    const kinds = (await ok("/holds/loose")).can, blank = (is: string) => kinds.find((k: any) => k.id === id(is));
    assert.deepEqual([blank("loot").blanks.map((x: any) => [x.key, x.find, x.choices]), ["item", "loot", "discovery", "placement"].map((is) => blank(is).find)], [[["value", "value", []], ["type", "type", ["copper", "silver", "gold"]], ["description", "description", []]], ["item", "loot", "discovery", undefined]]);
    assert.deepEqual((await all()).get(inn.id).values.placements, [a, b, c, l].map((r) => r.placement.id));
    // Measured anew, they stay where they are on the picture.
    await ok(`/holds/${inn.id}/scale`, "PUT", { across: 120 }, (await all()).get(inn.id).revision);
    assert.deepEqual([a, c].map((r) => r.placement.id).map(((m) => (x: string) => m.get(x).values.position)(await all())), [{ x: 2, y: 10 }, { x: 6, y: 10 }]);
    // In a campaign it's the campaign's alone.
    await ok("/versions", "POST", {});
    const camp = "/campaigns/" + (await ok("/campaigns", "POST", { name: "A" })).id;
    await put({ from: sword.id }, 9, camp);
    assert.deepEqual([(await all(camp)).get(inn.id).values.placements.length, (await all()).get(inn.id).values.placements.length], [5, 4]);
    // Off the level, each goes with all that's its own, and the world's item doesn't.
    const before = await all(), now = before.get(inn.id);
    await ok(`/holds/${inn.id}`, "PATCH", { values: { ...now.values, placements: [l.placement.id] } }, now.revision);
    const after = await all();
    assert.deepEqual([...before.keys()].filter((x) => !after.has(x)).sort(), [a, b, c].flatMap((r) => [r.placement.id, r.thing.id, ...r.parts.map((p: any) => p.id)]).sort());
    // What can't be leaves nothing behind.
    for (const [level, what, status] of [[inn.id, { is: id("creature") }, 400], [sword.id, { is: id("loot") }, 400], [inn.id, { from: inn.id }, 400], [inn.id, { from: "01a00000-0000-7000-8000-000000000000" }, 404], [inn.id, {}, 400]] as const) assert.equal((await send(`/holds/${level}/placements`, "POST", { ...what, at: { x: 1, y: 1 } })).status, status);
    assert.deepEqual(await all(), after);
  } finally { await s.t.app.close(); }
});

test("an item the designer says isn't a template is the only one there is: put down again it moves, off the level it was on", async () => {
  const s = await start();
  try {
    const d = withBuiltIns(diagram([entity("relic", "Item", [text("r-name", "name")]), entity("spot", "Placement", [{ id: "p-thing", group: "Fields", name: "thing", type: "One of Item, Lore", fieldType: { kind: "oneOf", of: ["relic", "lore"] } } as never]), entity("lore", "Lore", [text("l-name", "name")])])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app);
    // What the designer said it can be is still there.
    assert.deepEqual([card("item").id, card("placement").id, card("placement").rows.map((r: any) => [r.id, r.fieldType.of ?? r.name])], ["relic", "spot", [["p-thing", ["relic", "lore", "app-loot", "app-discovery"]], ["app-placement-position", "position"]]]);
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "levels", ref: card("level").id, type: "Level[]" }); card("level").rows.push(text("v-name", "name"));
    await s.draw(d);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", post = async (path: string, json: object) => { const r = await s.t.call(at + path, s.gm, { method: "POST", json }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body; };
    const [inn, attic] = [await post("", { in: "levels", is: card("level").id, values: { name: "Inn" } }), await post("", { in: "levels", is: card("level").id, values: { name: "Attic" } })], crown = await post("", { in: "items", is: "relic", values: { name: "Crown" } });
    const put = (level: any, x: number) => post(`/${level.id}/placements`, { from: crown.id, at: { x, y: 1 } }), on = async () => { const things = (await s.t.call(at, s.gm)).body.find((l: any) => l.key === "levels").things; return [inn, attic].map((l) => (things.find((t: any) => t.id === l.id).values.placements ?? []).length); };
    const a = await put(inn, 1), b = await put(inn, 2);
    assert.deepEqual([a.thing.id, b.thing.id, b.placement.id, b.placement.values.position.x, await on()], [crown.id, crown.id, a.placement.id, 2, [1, 0]]);
    const c = await put(attic, 3);
    assert.deepEqual([c.thing.id, c.placement.values.position.x, await on(), (await s.t.call(at + "/loose", s.gm)).body.things.map((t: any) => t.id)], [crown.id, 3, [0, 1], [c.placement.id]]);
  } finally { await s.t.app.close(); }
});

test("a discovery grants things, and says who each goes to: knowledge, loot and an objective made there, an item as a copy, each gone with its grant", async () => {
  const s = await start();
  try {
    const d = withBuiltIns(diagram([])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app), id = (app: string) => card(app).id;
    // Who receives it is on Grant, and starts as the default, for where that's implied.
    assert.deepEqual([card("grant").rows.map((r: any) => r.type), Object.values(card("grant").values), card("recipient").rows.map((r: any) => [r.name, r.app])], [["One of Knowledge, Item, Modifier, Objective, Loot", "Recipient", "Text"], [card("recipient").rows[0].id], [["default", true], ["discoverer", true], ["everyone revealed to", true], ["party", true]]]);
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "levels", ref: id("level"), type: "Level[]" }); card("level").rows.push(text("v-name", "name"));
    await s.draw(d);
    const w = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", send = (path: string, method = "GET", json?: object, ifMatch?: number) => s.t.call(w + path, s.gm, { method, ...(json ? { json } : {}), ...(ifMatch === undefined ? {} : { ifMatch }) });
    const ok = async (...a: Parameters<typeof send>) => { const r = await send(...a); assert.ok(r.status < 300, `${a[1] ?? "GET"} ${a[0]}: ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
    const all = async () => new Map<string, any>([...(await ok("/loose")).things, ...(await ok("")).flatMap((l: any) => l.things)].map((t: any) => [t.id, t]));
    const inn = await ok("", "POST", { in: "levels", is: id("level"), values: { name: "Inn", scale: 60 } }), sword = await ok("", "POST", { in: "items", is: id("item"), values: { name: "Shortsword" } });
    await ok("", "POST", { in: { thing: sword.id, field: "description", under: null }, is: id("disclosedDescription"), values: { public: "A plain blade." } });
    const found = (await ok(`/${inn.id}/placements`, "POST", { is: id("discovery"), at: { x: 1, y: 2 } })).thing, before = await all();
    const grant = (what: object, to: string) => ok(`/${found.id}/grants`, "POST", { ...what, to });
    const known = await grant({ is: id("knowledge") }, "everyone revealed to"), item = await grant({ from: sword.id }, "discoverer"), goal = await grant({ is: id("objective") }, "party"), loot = await grant({ is: id("loot") }, "discoverer"), mod = await grant({ is: id("modifier") }, "discoverer"), four = [known, item, goal, loot, mod];
    assert.deepEqual(four.map((g) => [g.grant.values.recipient, g.grant.values.granted === g.thing.id, g.thing.values, g.parts.length]), [["everyone revealed to", true, { title: null, veracity: null, description: null }, 0], ["discoverer", true, { name: "Shortsword", description: item.parts[0].id, discoveries: null }, 1], ["party", true, { title: null, description: null }, 0], ["discoverer", true, { value: null, type: null, description: null }, 0], ["discoverer", true, { value: null, type: null }, 0]]);
    assert.deepEqual([mod.discovery.values.grants, mod.discovery.revision, item.thing.source.id], [four.map((g) => g.grant.id), (await all()).get(found.id).revision, sword.id]);
    // What it is, and what a new one's true or not, is as the system says.
    const kinds = (await ok("/loose")).can, blank = (is: string) => kinds.find((k: any) => k.id === id(is));
    assert.deepEqual([blank("knowledge").blanks.map((b: any) => [b.key, b.find, b.choices]), ["knowledge", "objective", "modifier"].map((is) => blank(is).find)], [[["title", "title", []], ["veracity", "veracity", ["truth", "belief", "rumor", "falsehood"]], ["description", "description", []]], ["knowledge", "objective", "modifier"]]);
    // Without its grant, what was granted is gone, and only that.
    await ok(`/${found.id}`, "PATCH", { values: { ...mod.discovery.values, grants: [goal.grant.id] } }, mod.discovery.revision);
    assert.deepEqual([...(await all()).keys()].filter((x) => !before.has(x)).sort(), [goal.grant.id, goal.thing.id].sort());
    // What can't be leaves nothing behind.
    const was = await all();
    for (const [at, what, to, status] of [[found.id, { is: id("creature") }, "party", 400], [inn.id, { is: id("loot") }, "party", 400], [found.id, { is: id("loot") }, "nobody", 400], [found.id, { from: "01a00000-0000-7000-8000-000000000000" }, "party", 404]] as const) assert.equal((await send(`/${at}/grants`, "POST", { ...what, to })).status, status);
    assert.deepEqual(await all(), was);
    // Off the level, a discovery goes with all it grants.
    const now = was.get(inn.id);
    await ok(`/${inn.id}`, "PATCH", { values: { ...now.values, placements: [] } }, now.revision);
    assert.deepEqual([...(await all()).keys()].sort(), [...before.keys()].filter((x) => x !== found.id && before.get(x).values.thing !== found.id).sort());
  } finally { await s.t.app.close(); }
});

test("what the designer drew for grants is that: Discovery's list of Grant, an Objective with a name, their own Modifier Type; and an item there's only one of moves from the map to a discovery and back", async () => {
  const s = await start();
  try {
    const d = withBuiltIns(diagram([entity("relic", "Item", [text("r-name", "name")]), entity("goal", "Objective", [text("o-name", "name")]), entity("gift", "Grant", [{ id: "g-what", group: "Fields", name: "granted", type: "One of Item, Lore", fieldType: { kind: "oneOf", of: ["relic", "lore"] } } as never]), entity("lore", "Lore", [text("l-name", "name")]),
      entity("clue", "Discovery", [text("c-name", "name"), { id: "c-grant", group: "Relationships", name: "grant", ref: "gift", type: "Grant[]" } as never])])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app);
    assert.deepEqual([card("discovery").rows.filter((r: any) => /grant/.test(r.name)).map((r: any) => [r.id, r.name, r.type, r.find]), card("objective").rows.map((r: any) => [r.id, r.name, r.find]), card("grant").rows.map((r: any) => r.type)], [[["c-grant", "grant", "List of Grant", "grants"]], [["o-name", "name", "title"], ["app-objective-description", "description", "description"]], ["One of Item, Lore, Knowledge, Modifier, Objective, Loot", "Recipient", "Text"]]);
    assert.equal(JSON.stringify(withBuiltIns(d)), JSON.stringify(d), "and it's the same the next time");
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "levels", ref: card("level").id, type: "Level[]" }); card("level").rows.push(text("v-name", "name"));
    await s.draw(d);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", post = async (path: string, json: object) => { const r = await s.t.call(at + path, s.gm, { method: "POST", json }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body; };
    const inn = await post("", { in: "levels", is: card("level").id, values: { name: "Inn" } }), crown = await post("", { in: "items", is: "relic", values: { name: "Crown" } }), put = (what: object) => post(`/${inn.id}/placements`, { ...what, at: { x: 1, y: 1 } });
    const loose = async () => (await s.t.call(at + "/loose", s.gm)).body.things, clue = await put({ is: "clue" });
    await put({ from: crown.id });
    const g = await post(`/${clue.thing.id}/grants`, { from: crown.id, to: "party" });
    assert.deepEqual([g.thing.id, g.discovery.values.grant, (await loose()).map((t: any) => t.id).sort()], [crown.id, [g.grant.id], [clue.placement.id, clue.thing.id, g.grant.id].sort()], "off the map");
    const back = await put({ from: crown.id });
    assert.deepEqual([(await loose()).find((t: any) => t.id === clue.thing.id).values.grant, (await loose()).map((t: any) => t.id).sort()], [null, [clue.placement.id, clue.thing.id, back.placement.id].sort()], "and back on it");
  } finally { await s.t.app.close(); }
});

test("a modifier is for something a character has: Modifier Type is every entity that has modifiers, and a grant says which of theirs", async () => {
  const s = await start();
  try {
    const many = (id: string, name: string, of: string) => ({ id, group: "Relationships", name, ref: of, type: "Modifier[]" }) as never, map = (id: string, name: string, key: string, value: string) => ({ id, group: "Fields", name, type: "Map", fieldType: { kind: "map", key, value: { kind: "entity", id: value } } }) as never;
    const kinds = (id: string, name: string, ...all: string[]) => ({ ...entity(id, name, all.map((v) => ({ id: `${id}-${v}`, group: "Values", name: v, type: "" }) as never)), kind: "enum" }) as never;
    const d = withBuiltIns(diagram([entity("mod", "Modifier", [text("m-note", "note")]), kinds("which", "Attribute Type", "strength", "dexterity"), kinds("slot", "Equipment Slot", "hand"), entity("attr", "Attribute", [many("a-m", "modifier", "mod")]), entity("relic", "Item", [text("r-name", "name")]), { ...(entity("weapon", "Weapon", [many("w-m", "modifiers", "mod")]) as object), kindOf: "relic" } as never, entity("trap", "Trap", [many("t-m", "modifiers", "mod")]),
      entity("hero", "Character", [text("h-name", "name"), map("h-a", "attributes", "which", "attr"), map("h-e", "equipment", "slot", "relic")])])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app), called = (x: any) => x.cards.find((c: any) => c.app === "modifierType").rows.map((r: any) => [r.name, r.app]);
    assert.deepEqual(called(d), [["attribute", true], ["weapon", true], ["trap", true]]);
    assert.equal(JSON.stringify(withBuiltIns(d)), JSON.stringify(d), "and it's the same the next time");
    // One that's called something else, or has none any more, is as it is now.
    const later = structuredClone(d); later.cards.find((c: any) => c.id === "attr").name = "Ability"; later.cards.find((c: any) => c.id === "trap").rows = [];
    assert.deepEqual(called(withBuiltIns(later)).map(([n]: any) => n).sort(), ["ability", "weapon"]);
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "levels", ref: card("level").id, type: "Level[]" }); card("level").rows.push(text("v-name", "name"));
    await s.draw(d);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", post = async (path: string, json: object) => { const r = await s.t.call(at + path, s.gm, { method: "POST", json }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body; };
    const inn = await post("", { in: "levels", is: card("level").id, values: { name: "Inn" } }), found = (await post(`/${inn.id}/placements`, { is: card("discovery").id, at: { x: 1, y: 1 } })).thing, g = await post(`/${found.id}/grants`, { is: "mod", to: "discoverer" });
    // A trap has modifiers too, but no character has a trap. A weapon is one they'll have by then.
    assert.deepEqual((await s.t.call(at + "/loose", s.gm)).body.can.find((k: any) => k.id === card("grant").id).blanks.find((b: any) => b.find === "target").targets, [{ type: "attribute", which: [{ value: "attributes/strength", label: "Strength" }, { value: "attributes/dexterity", label: "Dexterity" }], later: false }, { type: "weapon", which: [], later: true }]);
    const put = (target: string) => s.t.call(`${at}/${g.grant.id}`, s.gm, { method: "PATCH", json: { values: { ...g.grant.values, target } }, ifMatch: g.grant.revision });
    assert.deepEqual([(await put("attributes/luck")).status, (await put("attributes/strength")).body.values?.target], [400, "attributes/strength"]);
  } finally { await s.t.app.close(); }
});

test("a discovery is on a level with its trigger, or in an item and goes where that goes, and says what reveals it and who to", async () => {
  const s = await start();
  try {
    const d = withBuiltIns(diagram([entity("relic", "Item", [text("r-name", "name")], { template: true })])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app);
    assert.deepEqual(["itemUse", "audience"].map((is) => card(is).rows.map((r: any) => [r.name, r.app])), [[["taken", true], ["used", true]], [["discoverer", true], ["visible range", true], ["party", true], ["anyone", true]]]);
    assert.equal(JSON.stringify(withBuiltIns(d)), JSON.stringify(d), "and it's the same the next time");
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "levels", ref: card("level").id, type: "Level[]" }); card("level").rows.push(text("v-name", "name"));
    await s.draw(d);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", post = async (path: string, json: object) => { const r = await s.t.call(at + path, s.gm, { method: "POST", json }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body; };
    const all = async () => new Map<string, any>([...(await s.t.call(at, s.gm)).body.flatMap((l: any) => l.things), ...(await s.t.call(at + "/loose", s.gm)).body.things].map((t: any) => [t.id, t])), save = async (id: string, values: object) => { const t = (await all()).get(id); return s.t.call(`${at}/${id}`, s.gm, { method: "PATCH", json: { values: { ...t.values, ...values } }, ifMatch: t.revision }); };
    const blanks = (await s.t.call(at + "/loose", s.gm)).body.can, key = (app: string, find: string) => blanks.find((k: any) => k.id === card(app).id).blanks.find((b: any) => b.find === find).key, trigger = key("discovery", "trigger"), when = key("discovery", "when"), to = key("discovery", "audience"), carries = key("item", "discoveries");
    const level = blanks.find((k: any) => k.id === card("level").id).blanks.find((b: any) => b.place === "scale").key, bank = await post("", { in: "levels", is: card("level").id, values: { name: "Riverbank", [level]: 100 } });
    // On the level: what sets it off is its own, with an area that goes with the picture, and it's gone once it's taken out.
    const found = (await post(`/${bank.id}/placements`, { is: card("discovery").id, at: { x: 10, y: 10 } })).thing;
    assert.deepEqual([found.values[trigger], found.values[when], found.values[to]], [null, null, "party"]);
    const sets = await post("", { in: { thing: found.id, field: trigger, under: null }, is: card("trigger").id, values: { name: "Bridge road", area: { shape: "circle", radius: 5, x: 10, y: 20, facing: 0 } } });
    assert.equal((await all()).get(found.id).values[trigger], sets.id);
    const scaled = await s.t.call(`${at}/${bank.id}/scale`, s.gm, { method: "PUT", json: { across: 200 }, ifMatch: (await all()).get(bank.id).revision });
    assert.equal(scaled.status, 200, JSON.stringify(scaled.body));
    const area = (await all()).get(sets.id).values.area; assert.deepEqual([area.x, area.y, area.radius], [20, 40, 10]);
    assert.deepEqual([(await save(found.id, { [to]: "nobody" })).status, (await save(found.id, { [trigger]: null, [to]: "visible range" })).status, (await all()).has(sets.id)], [400, 200, false]);
    // In an item: a copy of that has a copy of it.
    const bell = await post("", { in: "items", is: "relic", values: { name: "River bell" } }), ferry = await post("", { in: { thing: bell.id, field: carries, under: null }, is: card("discovery").id, values: { name: "A ferryman can take you across", [when]: "used" } });
    const put = (await post(`/${bank.id}/placements`, { from: bell.id, at: { x: 1, y: 1 } })).thing, its = put.values[carries];
    assert.deepEqual([its.length, its[0] === ferry.id, (await all()).get(its[0])?.values[when]], [1, false, "used"]);
    // It's in one place: not also on a level, or in another.
    const other = await post("", { in: "items", is: "relic", values: { name: "Ferry horn" } }), twice = await save(other.id, { [carries]: [ferry.id] });
    assert.deepEqual([twice.status, twice.body.message], [400, "A ferryman can take you across is already in River bell."]);
    const there = (await all()).get(found.id), both = await save(other.id, { [carries]: [there.id] });
    assert.deepEqual([both.status, /is already on a level\.$/.test(both.body.message)], [400, true], JSON.stringify(both.body));
    const spot = [...(await all()).values()].find((t) => Object.values(t.values).includes(found.id)), moved = await save(spot.id, Object.fromEntries(Object.entries(spot.values).map(([k, v]) => [k, v === found.id ? ferry.id : v])));
    assert.equal(moved.status, 400, JSON.stringify(moved.body));
    // Taken out of the item, or with it, it's gone.
    assert.equal((await save(put.id, { [carries]: [] })).status, 200);
    assert.deepEqual([(await all()).has(its[0]), (await all()).has(ferry.id)], [false, true]);
  } finally { await s.t.app.close(); }
});

test("a hazard has any of the effects there are, and some of those cause its harm: a copy has the same ones, and one that's removed is off both", async () => {
  const s = await start();
  try {
    const FIRE = "6f0c1d52-9a3e-4b7a-8d21-0f4be2a91c01", d = withBuiltIns(diagram([])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app);
    card("hazard").template = true;
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "levels", ref: card("level").id, type: "Level[]" }, { id: "w-h", group: "Relationships", name: "hazards", ref: card("hazard").id, type: "Hazard[]" });
    d.library = { media: [], things: [{ id: FIRE, is: card("visualEffect").id, values: { [card("effect").rows.find((r: any) => r.fx === "name").id]: "Green fire" } }] };
    await s.draw(d);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", post = async (json: object) => { const r = await s.t.call(at, s.gm, { method: "POST", json }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body; };
    const all = async () => new Map<string, any>([...(await s.t.call(at, s.gm)).body.flatMap((l: any) => l.things), ...(await s.t.call(at + "/loose", s.gm)).body.things].map((t: any) => [t.id, t]));
    const inn = await post({ in: "levels", is: card("level").id, values: {} }), roar = await post({ in: "effects", is: card("audioEffect").id, values: { name: "Roar" } }), before = (await all()).size;
    const put = (values: object, from?: string) => post({ in: { thing: inn.id, field: "hazards", under: null }, is: card("hazard").id, ...(from ? { from } : {}), values });
    const floor = await post({ in: "hazards", is: card("hazard").id, values: { name: "Floor", effects: [FIRE, roar.id], harmfulEffects: [FIRE] } }), copy = await put({}, floor.id);
    assert.deepEqual([copy.values.effects, copy.values.harmfulEffects, (await all()).size], [[FIRE, roar.id], [FIRE], before + 2]);
    const both = await s.t.call(`${at}/${floor.id}`, s.gm, { method: "PATCH", json: { values: { ...floor.values, harmfulEffects: [roar.id, FIRE] } }, ifMatch: floor.revision });
    assert.deepEqual([both.status, both.body.values?.harmfulEffects], [200, [roar.id, FIRE]], JSON.stringify(both.body));
    const gone = await s.t.call(`${at}/${roar.id}`, s.gm, { method: "DELETE", ifMatch: roar.revision });
    assert.ok(gone.status < 300, JSON.stringify(gone.body));
    const left = (await all()).get(floor.id).values;
    assert.deepEqual([left.effects, left.harmfulEffects], [[FIRE], [FIRE]]);
  } finally { await s.t.app.close(); }
});
test("a discovery is given away by any number of cues: each a trigger of its own, and one of the effects there are, which stays when the cue's gone", async () => {
  const s = await start();
  try {
    const FIRE = "6f0c1d52-9a3e-4b7a-8d21-0f4be2a91c01", d = withBuiltIns(diagram([])) as any, card = (app: string) => d.cards.find((c: any) => c.app === app);
    assert.deepEqual(card("cue").rows.map((r: any) => [r.name, r.fieldType.id]), [["trigger", card("trigger").id], ["effect", card("effect").id]]);
    card("world").rows.push({ id: "w-l", group: "Relationships", name: "levels", ref: card("level").id, type: "Level[]" }); card("level").rows.push(text("v-name", "name"));
    d.library = { media: [], things: [{ id: FIRE, is: card("visualEffect").id, values: { [card("effect").rows.find((r: any) => r.fx === "name").id]: "Green fire" } }] };
    await s.draw(d);
    const at = "/worlds/" + (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body.id + "/holds", post = async (path: string, json: object) => { const r = await s.t.call(at + path, s.gm, { method: "POST", json }); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body; };
    const all = async () => new Map<string, any>([...(await s.t.call(at, s.gm)).body.flatMap((l: any) => l.things), ...(await s.t.call(at + "/loose", s.gm)).body.things].map((t: any) => [t.id, t])), save = async (id: string, values: object) => { const t = (await all()).get(id), r = await s.t.call(`${at}/${id}`, s.gm, { method: "PATCH", json: { values: { ...t.values, ...values } }, ifMatch: t.revision }); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
    const inn = await post("", { in: "levels", is: card("level").id, values: { name: "Inn", scale: 100 } }), found = (await post(`/${inn.id}/placements`, { is: card("discovery").id, at: { x: 10, y: 10 } })).thing;
    const creak = await post("", { in: "effects", is: card("audioEffect").id, values: { name: "Creaking" } }), cue = () => post("", { in: { thing: found.id, field: "cues", under: null }, is: card("cue").id, values: {} }), one = await cue(), two = await cue();
    const board = await post("", { in: { thing: one.id, field: "trigger", under: null }, is: card("trigger").id, values: { name: "Loose floorboard", area: { shape: "circle", radius: 5, x: 10, y: 20, facing: 0 } } });
    // One of the system's, then the world's, and the other way around.
    for (const [c, effects] of [[one, [FIRE, creak.id]], [two, [creak.id, FIRE]]] as const) for (const effect of effects) { assert.equal((await save(c.id, { effect })).values.effect, effect); assert.equal((await all()).get(c.id).values.effect, effect); }
    assert.deepEqual([(await all()).get(found.id).values.cues, (await all()).get(one.id).values], [[one.id, two.id], { trigger: board.id, effect: creak.id }]);
    // What sets it off is on the picture where it was.
    const scaled = await s.t.call(`${at}/${inn.id}/scale`, s.gm, { method: "PUT", json: { across: 200 }, ifMatch: (await all()).get(inn.id).revision }), { x, y, radius } = (await all()).get(board.id).values.area;
    assert.deepEqual([scaled.status, x, y, radius], [200, 20, 40, 10]);
    await save(found.id, { cues: [two.id] });
    const left = await all();
    assert.deepEqual([one.id, board.id, two.id, creak.id].map((id) => left.has(id)), [false, false, true, true]);
  } finally { await s.t.app.close(); }
});
