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
    assert.deepEqual([(await lists()).length, list.key, list.label, list.things, list.can.map((c: any) => c.name)], [1, "characters", "Characters", [], ["Character"]]);
    assert.deepEqual(list.can[0].blanks.map((b: any) => [b.label, b.type, b.keys, b.starts, b.holds]), [["Name", "text", null, null, ""], ["Strength", "number", null, 10, ""], ["Scores", "number", ["constitution", "wisdom"], { wisdom: 9 }, ""], ["Skills", null, null, null, "Skill"]]);
    assert.equal(list.can[0].blanks[3].noList, true, "World has no list of Skill, so there's nothing to pick from");

    const add = (json: object) => s.t.call(at, s.gm, { method: "POST", json });
    const made = await add({ in: "characters", is: "pc", values: { name: "Annika", Strength: 15, scores: { constitution: 12, wisdom: null } } });
    assert.equal(made.status, 201, JSON.stringify(made.body));
    assert.deepEqual([made.body.name, made.body.what, made.body.values], ["Annika", "Character", { name: "Annika", Strength: 15, scores: { constitution: 12, wisdom: null } }]);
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
    assert.deepEqual([now.map((l) => [l.label, l.can.map((c: any) => c.name)]), now[0].things[0].values.Strength, now[0].can[0].blanks[1].label], [[["Characters", ["Character"]], ["Foes", ["Beast", "Wolf"]]], 8, "Might"]);
    assert.equal((await add({ in: "foes", is: "wolf", values: { name: "Grey" } })).body.what, "Wolf");

    assert.equal((await s.t.call(`${at}/${made.body.id}`, s.gm, { method: "DELETE", ifMatch: changed.body.revision })).status, 204);
    assert.deepEqual((await lists()).map((l) => l.things.map((t: any) => t.name)), [["Bram"], ["Grey"]]);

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
    assert.deepEqual([bad.status, bad.body.message], [400, "Skills has something that isn't in Skills."]);
    // The list goes from World, then comes back: what was picked is still there, even if it was saved meanwhile.
    await s.draw(model());
    const without = await save({ name: "Anni" }, next.body.revision);
    assert.equal(without.status, 200, JSON.stringify(without.body)); assert.equal("skills" in without.body.values, false);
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
