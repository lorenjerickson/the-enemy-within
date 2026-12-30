import assert from "node:assert/strict";
import test from "node:test";
import { copiesFor, isTemplate, leftBy } from "../src/system/templates.ts";
import { goesWith, inNone, LIVES, blanksOf, cantFill, cantPick, CAMPAIGNS_OWN, startMoved, filledIn, fillWorld, inCampaign, inLibrary, inLists, worldLists, worldsOwn, WORLDS_OWN } from "../src/system/held-by-world.ts";
import { entityOf } from "../src/system/on-the-map.ts";

const kinds = {
  world: { name: "World", drawn: true, fields: { system: { type: "sys", name: "system" }, characters: { type: "pc[]", name: "characters" }, foes: { type: "oneOf<pc,beast>[]", name: "foes" }, users: { type: "user[]", name: "users" }, days: { type: "int[]", name: "days" }, chief: { type: "pc", name: "chief" } } },
  sys: { name: "System", drawn: true, fields: {} }, user: { name: "User", drawn: true, fields: {} },
  pc: { name: "Character", drawn: true, fields: { name: { type: "text", name: "name" }, strength: { type: "int", name: "Strength" }, inspired: { type: "bool", name: "inspired" }, hitDice: { type: "diceFormula", name: "hit dice" }, size: { type: "sizes", name: "size" },
    scores: { type: "map<abilities,int>", name: "scores" }, tongues: { type: "text[]", name: "tongues" }, skills: { type: "skill[]", name: "skills" } }, values: { strength: 10, scores: { STR: 10 }, tongues: { 0: "Common" } } },
  rogue: { name: "Rogue", kindOf: "pc", drawn: true, fields: { sneak: { type: "diceFormula", name: "sneak" } }, values: { sneak: "1d6" } },
  beast: { name: "Beast", drawn: true, fields: { kind: { type: "text", name: "kind" } } }, skill: { name: "Skill", drawn: true, fields: {} },
};
const cards = [["world", "world"], ["sys", "system"], ["user", "user"], ["pc"], ["beast"]].map(([id, app]) => ({ id: id!, app, name: id, kind: "entity", rows: [] }));
const b = { kinds, lists: { abilities: { name: "Ability", values: ["STR", "DEX"] }, sizes: { name: "Size", values: ["small", "medium"] } }, diagram: { cards } };

test("World's lists of the designer's own entities are what a world holds, with whatever is a kind of one", () => {
  assert.deepEqual(worldLists(b).map((l) => [l.key, l.label, l.can.map((c) => c.name)]), [["characters", "Characters", ["Character", "Rogue"]], ["foes", "Foes", ["Character", "Beast", "Rogue"]]]);
  assert.deepEqual(worldLists({ kinds }), [], "a system with no World of its own has none");
});

test("each field is filled in by its type, from what its entity starts as; one that holds an entity has one of the world's things, whether or not World has a list of them", () => {
  assert.deepEqual(blanksOf(b, "rogue").map((x) => [x.key, x.type, x.many, x.keys, x.starts]), [
    ["name", "text", false, null, null], ["strength", "number", false, null, 10], ["inspired", "yes-no", false, null, null], ["hitDice", "dice", false, null, null], ["size", "choice", false, null, null],
    ["scores", "number", false, ["STR", "DEX"], { STR: 10 }], ["tongues", "text", true, null, ["Common"]], ["skills", "pick", true, null, null], ["sneak", "dice", false, null, "1d6"]]);
  const skills = blanksOf(b, "pc").find((x) => x.key === "skills")!;
  assert.deepEqual([skills.holds, skills.of, skills.from], ["Skill", ["skill"], []]);
});

test("what doesn't fit a field is refused, saying what does", () => {
  const no = (v: Record<string, unknown>) => cantFill(b, "pc", v);
  assert.equal(no({ name: "Annika", strength: 14, inspired: false, hitDice: "1d8 + 2", size: "small", scores: { STR: 15, DEX: null }, tongues: ["Elvish"] }), undefined);
  assert.equal(no({ strength: "strong" }), "Strength has to be a number.");
  assert.equal(no({ hitDice: "lots" }), "Hit dice has to be a dice formula, like 2d6 + 1.");
  assert.equal(no({ size: "huge" }), "Size has to be one of its choices.");
  assert.equal(no({ scores: { STR: "x" } }), "Scores, Str, has to be a number.");
  assert.equal(no({ scores: { LUCK: 3 } }), "Scores has nothing called LUCK.");
  assert.equal(no({ skills: "s1" }), "Skills has to be a list.");
  assert.equal(no({ might: 3 }), "There's no field called might to fill in.");
});

test("the rules get one as its entity starts, with what was filled in; what no longer fits is as it starts", () => {
  const h = { id: "1", in: "characters", is: "pc", values: { name: "Annika", strength: null, scores: { STR: 15, DEX: null }, size: "huge", might: 3 } };
  assert.deepEqual(inLists(b, [h])[0]!.things[0]!.thing, { $id: "thing:1", $is: "pc", name: "Annika", scores: { STR: 15 }, tongues: ["Common"] });
  assert.deepEqual(filledIn(b, "pc", h.values, [h]), { name: "Annika", strength: null, inspired: null, hitDice: null, size: null, scores: { STR: 15, DEX: null }, tongues: ["Common"], skills: null });
  const wolf = { id: "2", in: "foes", is: "beast", values: { kind: "Wolf" } }, plain = { id: "3", in: "foes", is: "beast", values: {} };
  assert.deepEqual(inLists(b, [h, wolf, plain, { ...h, id: "4", in: "gone" }]).map((l) => [l.list.key, l.things.map((t) => t.name)]), [["characters", ["Annika"]], ["foes", ["Wolf", "Beast"]]]);
});

/** The same, with skills on World, someone's rival and what's worn in each slot; a Longsword is what a hand starts with. */
const more = structuredClone(b) as any;
more.kinds.world.fields.skills = { type: "skill[]", name: "skills" }; more.kinds.world.fields.gear = { type: "gear[]", name: "gear" };
more.kinds.skill.fields.name = { type: "text", name: "name" }; more.kinds.gear = { name: "Gear", drawn: true, fields: { name: { type: "text", name: "name" }, slot: { type: "slots", name: "slot" } } };
Object.assign(more.kinds.pc.fields, { rival: { type: "oneOf<pc,beast>", name: "rival" }, worn: { type: "map<slots,gear>", name: "worn", match: "slot" }, holding: { type: "gear", name: "holding" }, player: { type: "user", name: "player" } });
more.kinds.pc.values.holding = { $start: "gear" }; more.lists.slots = { name: "Slot", values: ["head", "feet"] };
const one = (id: string, list: string, is: string, values: object = {}) => ({ id, in: list, is, values: values as Record<string, unknown> });
const arcana = one("s1", "skills", "skill", { name: "Arcana" }), stealth = one("s2", "skills", "skill", { name: "Stealth" }), hat = one("g1", "gear", "gear", { name: "Hat", slot: "head" }), wolf = one("w", "foes", "beast", { kind: "Wolf" });
const things = [arcana, stealth, hat, wolf];

test("a field that holds an entity picks from the lists World has of it; the app's own aren't picked", () => {
  const of = (key: string) => { const x = blanksOf(more, "pc").find((y) => y.key === key)!; return [x.type, x.from.map((l) => l.label)]; };
  assert.deepEqual(of("skills"), ["pick", ["Skills"]]);
  assert.deepEqual(of("rival"), ["pick", ["Characters", "Foes"]]);
  assert.deepEqual(of("holding"), ["pick", ["Gear"]]);
  assert.deepEqual(of("player"), [null, []]);
});

test("what's picked is the very thing in World's list, and two can pick each other", () => {
  const a = one("a", "characters", "pc", { name: "Annika", skills: ["s1", "s2"], rival: "c", worn: { head: "g1", feet: null } }), c = one("c", "characters", "pc", { name: "Cora", skills: ["s1", "gone"], rival: "a", holding: "g1" });
  const all = inLists(more, [...things, a, c]), of = (id: string) => all.flatMap((l) => l.things).find((t) => t.held.id === id)!.thing as any;
  assert.deepEqual([of("a").skills.map((s: any) => s.name), of("c").skills.map((s: any) => s.name)], [["Arcana", "Stealth"], ["Arcana"]], "one that's gone from the world isn't there");
  assert.equal(of("a").skills[0], of("s1")); assert.equal(of("c").skills[0], of("s1"));
  assert.equal(of("a").rival, of("c")); assert.equal(of("c").rival, of("a"));
  assert.deepEqual([of("a").worn, of("c").holding.name, of("a").holding], [{ head: of("g1") }, "Hat", undefined], "with none picked there's none, whatever its entity starts with");
});

test("a pick that isn't there, isn't one of those, or doesn't go under its key is refused", () => {
  const no = (values: object) => cantPick(more, one("a", "characters", "pc", values), things);
  assert.equal(no({ skills: ["s1"], rival: "w", worn: { head: "g1" } }), undefined);
  assert.equal(no({ skills: ["gone"] }), "Skills has something that isn't the world's to put there.");
  assert.equal(no({ rival: "s1" }), "Rival has something that isn't the world's to put there.");
  assert.match(no({ worn: { feet: "g1" } })!, /doesn't go there/);
});

test("a Media field is picked from the world's media library, and the rules get the id it has there", () => {
  const m = structuredClone(b) as any;
  Object.assign(m.kinds.pc.fields, { portrait: { type: "media", name: "portrait" }, sounds: { type: "media[]", name: "sounds" }, faces: { type: "map<sizes,media>", name: "faces" } });
  assert.deepEqual(blanksOf(m, "pc").slice(-3).map((x) => [x.key, x.type, x.many, x.keys, x.starts, x.holds]), [["portrait", "media", false, null, null, ""], ["sounds", "media", true, null, null, ""], ["faces", "media", false, ["small", "medium"], null, ""]]);
  const values = { name: "Annika", portrait: "m1", sounds: ["m2", "m1"], faces: { small: "m2", medium: null } }, h = { id: "a", in: "characters", is: "pc", values }, library = [inLibrary("m1"), inLibrary("m2")];
  assert.equal(cantFill(m, "pc", values) ?? cantPick(m, h, library), undefined);
  const [first, ...rest] = inLists(m, [h, ...library]).flatMap((l) => l.things.map((t) => t.thing as any));
  assert.deepEqual([rest, first.portrait, first.sounds, first.faces], [[], "m1", ["m2", "m1"], { small: "m2" }]);
  assert.equal(filledIn(m, "pc", values, [h, inLibrary("m2")]).portrait, null, "one that's gone isn't there");
  assert.equal(cantPick(m, { ...h, values: { portrait: "a" } }, [h, ...library]), "Portrait has something that isn't in Media.");
  assert.equal(cantFill(m, "pc", { portrait: 3 }), "Portrait has to be something in the world's media.");
  m.kinds.pc.fields.portrait.type = "text";
  assert.equal(filledIn(m, "pc", values, [h, ...library]).portrait, null, "a field that's Text now doesn't read what was picked for it");
});

test("World's own fields are filled in for the world itself: not what the app fills in, and not its lists", () => {
  const m = structuredClone(more) as any;
  Object.assign(m.kinds.world.fields, { name: { type: "text", name: "name" }, tale: { type: "text", name: "tale" }, year: { type: "int", name: "year" }, cover: { type: "media", name: "cover" } });
  m.kinds.world.values = { ...m.kinds.world.values, year: 1492 };
  const own = worldsOwn(m)!, key = (k: string) => own.blanks.find((x) => x.key === k);
  assert.deepEqual(["name", "characters", "foes"].map(key), [undefined, undefined, undefined]);
  assert.deepEqual([own.name, key("chief")!.type, key("chief")!.from.map((l) => l.label), key("year")!.starts, key("cover")!.type], ["World", "pick", ["Characters", "Foes"].slice(0, key("chief")!.from.length), 1492, "media"]);

  const start = () => ({ $is: own.id, name: "Faerun", tale: "old", year: 1492, chief: { $is: "pc", name: "whoever" } }) as any, a = one("a", "characters", "pc", { name: "Annika" });
  const plain = start(); fillWorld(m, plain, [a]);
  assert.deepEqual([plain.name, plain.year, plain.chief, plain.characters.map((c: any) => c.name)], ["Faerun", 1492, undefined, ["Annika"]], "before anything is filled in it's as World starts, with nothing picked");
  const full = start(); fillWorld(m, full, [a, inLibrary("m1", "Map.png"), one("o", WORLDS_OWN, own.id, { tale: "A cold year.", year: null, chief: "a", cover: "m1" })]);
  assert.deepEqual([full.name, full.tale, full.year, full.cover], ["Faerun", "A cold year.", undefined, "m1"]);
  assert.equal(full.chief, full.characters[0], "what's picked is the very one in World's list");
  assert.equal(worldsOwn({ kinds }), undefined);
});

test("what can be on a map is said for each thing that can go in a list, by what it's a kind of too, and as a drawing from before said it", () => {
  const can = (said: Record<string, object>) => { const m = structuredClone(b) as any; for (const [k, x] of Object.entries(said)) Object.assign(m.kinds[k], x); return worldLists(m).find((l) => l.key === "foes")!.can.map((c) => [c.name, c.onMap]); };
  assert.deepEqual(can({}), [["Character", false], ["Beast", false], ["Rogue", false]]);
  assert.deepEqual(can({ pc: { onMap: true } }), [["Character", true], ["Beast", false], ["Rogue", true]]);
  assert.deepEqual(can({ pc: { stands: "characters" }, beast: { stands: "hazards", onMap: false } }), [["Character", true], ["Beast", false], ["Rogue", true]]);
});

test("a run's tokens are the entity that was said to be them, else the only one that can be on a map", () => {
  const of = (kinds: object) => [entityOf({ kinds }, "character"), entityOf({ kinds }, "creature")];
  assert.deepEqual(of({ hero: { onMap: true, stands: "characters" }, item: { onMap: true } }), ["hero", undefined]);
  assert.deepEqual(of({ hero: { onMap: true }, rogue: { onMap: true, kindOf: "hero" }, skill: {} }), ["hero", "hero"]);
  assert.deepEqual(of({ hero: { onMap: true }, item: { onMap: true } }), [undefined, undefined], "nothing says which");
});

test("a thing made in another's field is the world's: the rules get that very thing, World's lists don't have it, and it goes when nothing that stays has it", () => {
  const p = { kinds: { world: { name: "World", drawn: true, fields: { location: { type: "place", name: "location", link: true } } }, place: { name: "Location", drawn: true, fields: { name: { type: "text", name: "name" }, places: { type: "place", name: "locations", link: true, many: true }, map: { type: "map_", name: "map", link: true } } },
    map_: { name: "Map", drawn: true, fields: { levels: { type: "level", name: "levels", link: true, many: true } } }, level: { name: "Map Level", drawn: true, fields: { name: { type: "text", name: "name" } } } }, lists: {}, diagram: { cards: [{ id: "world", app: "world", name: "World", kind: "entity", rows: [] }] } };
  const at = (id: string, is: string, values: object) => one(id, LIVES, is, values), root = at("r", "place", { name: "Faerun", places: ["t"], map: "m" }), town = at("t", "place", { name: "Town", map: "n", places: [] });
  const held = [one("o", WORLDS_OWN, "world", { location: "r" }), root, town, at("m", "map_", { levels: ["a", "b"] }), at("n", "map_", { levels: ["b"] }), at("a", "level", { name: "Cellar" }), at("b", "level", { name: "Street" })];
  const world = { $is: "world" } as any; fillWorld(p, world, held);
  assert.deepEqual([world.location.name, world.location.places[0].name, world.location.map.levels.map((l: any) => l.name)], ["Faerun", "Town", ["Cellar", "Street"]]);
  assert.equal(world.location.map.levels[1], world.location.places[0].map.levels[0], "one two of them have is one thing");
  assert.deepEqual([inLists(p, held), inNone(p, held).map((h) => h.id)], [[], ["r", "t", "m", "n", "a", "b"]]);
  assert.deepEqual([goesWith(p, held, "m"), goesWith(p, held, "t"), goesWith(p, held, "r").sort()], [["m", "a"], ["t", "n"], ["a", "b", "m", "n", "r", "t"]]);
  assert.equal(cantPick(p, { ...root, values: { map: "t" } }, held), "Map has something that isn't the world's to put there.");
});

test("a relationship from World to many is one of its lists, as a list field is", () => {
  const p = { kinds: { world: { name: "World", drawn: true, fields: { heroes: { type: "pc", name: "heroes", link: true, many: true }, chief: { type: "pc", name: "chief", link: true } } }, pc: { name: "Character", drawn: true, fields: {} } }, lists: {}, diagram: { cards: [{ id: "world", app: "world", name: "World", kind: "entity", rows: [] }] } };
  assert.deepEqual([worldLists(p).map((l) => l.key), worldsOwn(p)!.blanks.map((b) => [b.key, b.many])], [["heroes"], [["chief", false]]]);
});

test("a template is copied when it's chosen, with the templates in it and what's only in it; one that's already the thing's own isn't", () => {
  const link = (type: string, name: string, many?: true) => ({ type, name, link: true, ...(many ? { many } : {}) });
  const p = { kinds: { world: { name: "World", drawn: true, fields: { items: link("item", "items", true), beasts: link("beast", "beasts", true) } }, item: { name: "Item", drawn: true, template: true, fields: { name: { type: "text", name: "name" } } }, sword: { name: "Sword", drawn: true, kindOf: "item", fields: {} },
    beast: { name: "Beast", drawn: true, template: true, fields: { name: { type: "text", name: "name" }, gear: link("item", "gear", true), scores: link("scores", "scores"), lair: link("lair", "lair"), knows: link("skill", "knows") } }, scores: { name: "Scores", drawn: true, fields: { hp: { type: "int", name: "hp" } } }, skill: { name: "Skill", drawn: true, fields: {} }, lair: { name: "Lair", drawn: true, fields: { guards: link("beast", "guards", true) } } },
    lists: {}, diagram: { cards: [{ id: "world", app: "world", name: "World", kind: "entity", rows: [] }] } };
  assert.deepEqual(["sword", "item", "skill"].map((k) => isTemplate(p, k)), [true, true, false]);
  const rusty = one("rusty", "items", "sword", { name: "Rusty" }), bones = one("bones", "beasts", "beast", { name: "Bones", gear: ["rusty"], scores: "sc", lair: null, knows: "sneak" }), sc = one("sc", LIVES, "scores", { hp: 13 }), sneak = one("sneak", LIVES, "skill", {}), wise = one("wise", "beasts", "beast", { knows: "sneak" });
  const crypt = one("crypt", LIVES, "lair", { guards: ["bones", "bones"] }), held = [rusty, bones, sc, sneak, wise, one("crypt", LIVES, "lair", { guards: [] })];
  const { values, copies } = copiesFor(p, held, crypt);
  assert.deepEqual(copies.map((c) => [c.id, c.from, c.is]), [["copy:0", "rusty", "sword"], ["copy:1", "sc", "scores"], ["copy:2", "bones", "beast"], ["copy:3", "rusty", "sword"], ["copy:4", "sc", "scores"], ["copy:5", "bones", "beast"]]);
  assert.deepEqual([values, copies[2]!.values], [{ guards: ["copy:2", "copy:5"] }, { name: "Bones", gear: ["copy:0"], scores: "copy:1", lair: null, knows: "sneak" }], "what isn't a template and is another's too is the same one");
  // Its own copy stays as it is, and goes with all that's in it when it's taken out.
  const mine = one("b2", LIVES, "beast", { name: "Bones", gear: ["r2"] }), r2 = one("r2", LIVES, "sword", {}), had = one("crypt", LIVES, "lair", { guards: ["b2"] }), all = [rusty, bones, sc, sneak, mine, r2, had];
  assert.deepEqual(copiesFor(p, all, had), { values: { guards: ["b2"] }, copies: [] });
  assert.deepEqual([leftBy(p, all, had, { ...had, values: { guards: [] } }), leftBy(p, all, had, had)], [["b2", "r2"], []]);
  assert.deepEqual(leftBy(p, [...all], one("crypt", LIVES, "lair", { guards: ["bones"] }), had), [], "one the GM wrote stays");
});

test("a kind of a template can say it isn't one, for itself and its own kinds, and one of those that it is again", () => {
  const p = { kinds: { beast: { name: "Beast", template: true }, wolf: { name: "Wolf", kindOf: "beast" }, pc: { name: "Character", kindOf: "beast", template: false }, rogue: { name: "Rogue", kindOf: "pc" }, thug: { name: "Thug", kindOf: "rogue", template: true } } };
  assert.deepEqual(["beast", "wolf", "pc", "rogue", "thug"].map((k) => isTemplate(p, k)), [true, true, false, false, true]);
});

test("where something is is filled in as how far across and down, and the rules get it as a position; nowhere is nothing", () => {
  const p = { kinds: { world: { name: "World", drawn: true, fields: { spots: { type: "spot[]", name: "spots" } } }, spot: { name: "Spot", drawn: true, fields: { at: { type: "position", name: "at" }, path: { type: "position[]", name: "path" } } } }, lists: {}, diagram: { cards: [{ id: "world", app: "world", name: "World", kind: "entity", rows: [] }] } };
  assert.deepEqual(blanksOf(p, "spot").map((x) => [x.key, x.type, x.starts]), [["at", "position", null], ["path", null, null]]);
  assert.deepEqual([{ at: { x: 3.5, y: 0 } }, { at: null }].map((v) => cantFill(p, "spot", v)), [undefined, undefined]);
  for (const at of [3, { x: 1 }, { x: 1, y: "2" }, { x: 1, y: 2, z: 3 }]) assert.match(cantFill(p, "spot", { at } as never)!, /^At has to be a spot/);
  assert.deepEqual(inLists(p, [one("a", "spots", "spot", { at: { x: 3.5, y: 0 } }), one("b", "spots", "spot", { at: null })])[0]!.things.map((t) => t.thing), [{ $id: "thing:a", $is: "spot", at: { $is: "position", x: 3.5, y: 0 } }, { $id: "thing:b", $is: "spot" }]);
});

test("an area is a shape with its own sizes, any of them long or short; the rules get it with its position once it's somewhere", () => {
  const p = { kinds: { world: { name: "World", drawn: true, fields: { spells: { type: "spell[]", name: "spells" } } }, spell: { name: "Spell", drawn: true, fields: { reach: { type: "area", name: "reach" } } }, fireball: { name: "Fireball", drawn: true, kindOf: "spell", fields: {}, values: { reach: { shape: "circle", radius: 20 } } } }, lists: {}, diagram: { cards: [{ id: "world", app: "world", name: "World", kind: "entity", rows: [] }] } };
  assert.deepEqual([blanksOf(p, "spell"), blanksOf(p, "fireball")].map(([b]) => [b!.type, b!.starts]), [["area", null], ["area", { shape: "circle", radius: 20, x: null, y: null, facing: 0 }]]);
  const at = (reach: object | null) => cantFill(p, "spell", { reach } as never), cone = { shape: "cone", length: 60, width: 5, x: null, y: null, facing: 0 };
  assert.deepEqual([cone, { ...cone, length: 5, width: 60 }, { ...cone, width: null }, null].map(at), [undefined, undefined, undefined, undefined]);
  assert.deepEqual([{ ...cone, radius: 3 }, { ...cone, length: 0 }, { ...cone, x: 4 }, { shape: "star" }].map(at), ["Reach is a cone, which has no radius.", "Reach has to have a length of more than 0.", "Reach has to be somewhere both across and down, or nowhere.", "Reach has to be a rectangle, a cone, a line or a circle."]);
  const things = inLists(p, [one("a", "spells", "spell", { reach: { ...cone, x: 3, y: 4, facing: 90 } }), one("b", "spells", "fireball", {}), one("c", "spells", "fireball", { reach: null })])[0]!.things.map((t) => t.thing.reach);
  assert.deepEqual(things, [{ $is: "area", shape: "cone", length: 60, width: 5, facing: 90, position: { $is: "position", x: 3, y: 4 } }, { $is: "area", shape: "circle", radius: 20, facing: 0 }, undefined]);
});

test("a line is two points or more; the rules get it with how long it is", () => {
  const p = { kinds: { world: { name: "World", drawn: true, fields: { walls: { type: "wall[]", name: "walls" } } }, wall: { name: "Wall", drawn: true, fields: { run: { type: "line", name: "run" } } } }, lists: {}, diagram: { cards: [{ id: "world", app: "world", name: "World", kind: "entity", rows: [] }] } };
  const points = [{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 3, y: 10 }];
  assert.deepEqual([{ points }, null, { points: points.slice(0, 1) }, { points: [{ x: 1 }, { x: 2 }] }, "wall"].map((run) => cantFill(p, "wall", { run } as never)), [undefined, undefined, "Run has to have two points or more.", ...Array(2).fill("Run has to be points, each so far across and so far down.")]);
  assert.deepEqual(inLists(p, [one("a", "walls", "wall", { run: { points } })])[0]!.things[0]!.thing.run, { $is: "line", length: 11, points: points.map((x) => ({ $is: "position", ...x })) });
});

test("a campaign has what its Campaign entity says too: its lists before World's, even by the same name, and its own fields; World alone has none of that", () => {
  const k = { ...kinds, play: { name: "Campaign", drawn: true, fields: { name: { type: "text", name: "name" }, world: { type: "world", name: "world" }, characters: { type: "pc[]", name: "characters" }, startsAt: { type: "beast", name: "startsAt" } } } };
  const w = { ...b, kinds: k, diagram: { cards: [...cards, { id: "play", app: "campaign", name: "Campaign", kind: "entity", rows: [{ id: "r", group: "Fields", name: "world", type: "World", app: true }] }] } } as any, c = inCampaign(w);
  assert.deepEqual([worldLists(c).map((l) => l.key), worldLists(w).map((l) => l.key), inCampaign(w) === c], [["campaign:characters", "characters", "foes"], ["characters", "foes"], true]);
  assert.deepEqual([worldsOwn(c, CAMPAIGNS_OWN)!.blanks.map((x) => x.key), worldsOwn(c)!.blanks.filter((x) => x.type).map((x) => x.key)], [["startsAt"], ["days", "chief"]]);
  const one = (id: string, at: string, is: string, values = {}) => ({ id, in: at, is, values }), held = [one("a", "characters", "pc", { name: "Ada" }), one("v", "campaign:characters", "rogue", { name: "Vex" }), one("d", LIVES, "beast"), one("o", CAMPAIGNS_OWN, "play", { startsAt: "d" })];
  const world = { $is: "world" } as any, campaign = { $is: "play", world } as any; fillWorld(c, world, held, campaign);
  assert.deepEqual([world.characters.map((x: any) => x.name), campaign.characters.map((x: any) => x.name), campaign.startsAt.$is, campaign.world === world], [["Ada"], ["Vex"], "beast", true]);
  assert.deepEqual([goesWith(c, held, "d"), inNone(c, held).map((h) => h.id), inNone(w, held).map((h) => h.id)], [["d"], ["d"], ["v", "d"]]);
});

test("a campaign says which level its party starts on, and that level is still its location's; the area drawn there isn't kept for another level", () => {
  const k = { ...kinds, place: { name: "Location", drawn: true, fields: { levels: { type: "floor[]", name: "levels" } } }, floor: { name: "Level", drawn: true, template: true, fields: {} }, play: { name: "Campaign", drawn: true, fields: { at: { type: "floor", name: "starting level", party: "level" }, where: { type: "area", name: "starting area", party: "area" } } } };
  const c = inCampaign({ ...b, kinds: k, diagram: { cards: [...cards, { id: "play", app: "campaign", name: "Campaign", kind: "entity", rows: [] }] } } as any), box = { shape: "circle", radius: 5, x: 1, y: 2, facing: 0 };
  assert.deepEqual(worldsOwn(c, CAMPAIGNS_OWN)!.blanks.map((x) => [x.label, x.type, x.party]), [["Starting level", "pick", "level"], ["Starting area", "area", "area"]]);
  const own = { id: "o", in: CAMPAIGNS_OWN, is: "play", values: { at: "s", where: box } }, held = [{ id: "p", in: LIVES, is: "place", values: { levels: ["s"] } }, { id: "s", in: LIVES, is: "floor", values: {} }, own];
  assert.deepEqual([goesWith(c, held, "p"), copiesFor(c, held, own).copies], [["p", "s"], []], "it goes with its location, and it's that very level that's chosen");
  const moved = (now: object) => startMoved(c, own.values, { ...own.values, ...now }).where;
  assert.deepEqual([moved({}), moved({ at: "t" }), moved({ at: null }), moved({ at: "t", where: { ...box, x: 9 } })], [box, null, null, { ...box, x: 9 }]);
  assert.equal(moved({ at: "t", where: Object.fromEntries(Object.entries(box).reverse()) }), null, "in whatever order it's said");
});
