/**
 * F4b's API: a level's walls, doors, windows and level links; a line broken in two; a link to another level and its
 * link back; a busy level isn't removed; a campaign opens a world door and gives it back; a run reads them. In memory
 * and on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { BrokenStructure, Level, Location, Structure } from "@wanderlust/contracts";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";
import { structureFields } from "../src/f4b.structures.ts";

type Stores = () => Promise<{ repos?: Parameters<typeof setUp>[2]; drop: () => Promise<void> }>;
const inMemory: Stores = async () => ({ drop: async () => {} });
const onPostgres: Stores = async () => {
  const db = await freshDatabase();
  return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() };
};

test("F4b2: a piece saved before its flags were stored reads as its kind always behaved", () => {
  const old = (kind: string, more: Record<string, unknown> = {}) => structureFields({ fields: { kind, a: { x: 0, y: 0 }, b: { x: 1, y: 0 }, ...more }, links: [] } as never);
  const f = (x: ReturnType<typeof old>) => [x.blocksMovement, x.blocksSight, x.blocksLight, x.opens];
  assert.deepEqual([f(old("wall")), f(old("window")), f(old("door")), f(old("link"))], [[true, true, true, false], [true, false, false, false], [true, true, true, true], [false, false, false, false]]);
  assert.deepEqual(f(old("door", { blocksSight: false })), [true, false, true, true], "a stored flag wins over the kind's");
});

for (const [where, stores] of [["in memory", inMemory], ["on PostgreSQL", onPostgres]] as const) {
  async function inn() {
    const s = await stores();
    const t0 = await setUp([], undefined, s.repos);
    const t = { ...t0, app: { close: async () => { await t0.app.close(); await s.drop(); } } };
    const loren = await t.token("email|loren", "loren@example.test");
    await t.call("/me", loren);
    const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
    const at = `/worlds/${w}`;
    const place = (await t.call(`${at}/locations`, loren, { method: "POST", json: { fields: { name: "The Sleeping Dog", description: "", parent: null } } })).body as Location;
    const level = async (name: string) => (await t.call(`${at}/levels`, loren, { method: "POST", json: { fields: { name, location: place.id }, place: null } })).body as Level;
    const ground = await level("Ground floor"), cellar = await level("Cellar");
    return { ...t, loren, at, place, ground, cellar };
  }

  test(`${where}: F4b2: a piece takes its kind's flags; a cell door is drawn with its own; flags change; a trigger can open anything that opens`, async () => {
    const t = await inn();
    try {
      const draw = (fields: Record<string, unknown>) => t.call(`${t.at}/structures`, t.loren, { method: "POST", json: { fields } });
      const flagsOf = (x: Structure) => [x.fields.blocksMovement, x.fields.blocksSight, x.fields.blocksLight, x.fields.opens];
      const wall = (await draw({ kind: "wall", level: t.ground.id, a: { x: 0, y: 0 }, b: { x: 20, y: 0 } })).body as Structure;
      const window = (await draw({ kind: "window", level: t.ground.id, a: { x: 0, y: 5 }, b: { x: 5, y: 5 } })).body as Structure;
      assert.deepEqual([flagsOf(wall), flagsOf(window)], [[true, true, true, false], [true, false, false, false]]);
      const cell = await draw({ kind: "door", level: t.ground.id, a: { x: 20, y: 0 }, b: { x: 25, y: 0 }, blocksSight: false, blocksLight: false });
      assert.equal(cell.status, 201, JSON.stringify(cell.body));
      assert.deepEqual(flagsOf(cell.body as Structure), [true, false, false, true], "a cell door: shut to people, seen and lit through, opens");
      const curtain = await t.call(`${t.at}/structures/${wall.id}`, t.loren, { method: "PATCH", ifMatch: wall.revision, json: { fields: { blocksMovement: false } } });
      assert.deepEqual([curtain.status, flagsOf(curtain.body as Structure)], [200, [false, true, true, false]]);
      const trigger = (target: string) => t.call(`${t.at}/triggers`, t.loren, { method: "POST", json: { fields: { level: t.ground.id, shape: { kind: "thing", at: { x: 2, y: 2 } }, steps: [{ do: "open-door", target }] } } });
      const onCell = await trigger((cell.body as Structure).id);
      assert.equal(onCell.status, 201, `a cell door opens, so a trigger may open it: ${JSON.stringify(onCell.body)}`);
      const onWindow = await trigger(window.id);
      assert.deepEqual([onWindow.status, onWindow.body.message], [400, `"Open a door" needs a door of this world's: choose one.`]);
    } finally {
      await t.app.close();
    }
  });

  test(`${where}: walls, a locked door and a link down; a wall broken in two; the link back; a busy level isn't removed`, async () => {
    const t = await inn();
    try {
      const draw = (fields: Record<string, unknown>, at = t.at) => t.call(`${at}/structures`, t.loren, { method: "POST", json: { fields } });
      const wall = await draw({ kind: "wall", level: t.ground.id, a: { x: 0, y: 0 }, b: { x: 20, y: 0 } });
      assert.equal(wall.status, 201, JSON.stringify(wall.body));
      assert.deepEqual([wall.body.fields.open, wall.body.fields.lockDc, wall.body.leadsToName], [false, 15, null]);
      const door = (await draw({ kind: "door", level: t.ground.id, a: { x: 20, y: 0 }, b: { x: 25, y: 0 }, name: "Front door", locked: true })).body as Structure;
      assert.deepEqual([door.fields.name, door.fields.locked], ["Front door", true]);
      const same = await draw({ kind: "wall", level: t.ground.id, a: { x: 3, y: 3 }, b: { x: 3, y: 3 } });
      assert.deepEqual([same.status, same.body.message], [400, "A wall needs two different ends."]);
      const self = await draw({ kind: "link", level: t.ground.id, a: { x: 5, y: 5 }, b: { x: 10, y: 10 }, leadsTo: t.ground.id });
      assert.deepEqual([self.status, self.body.message], [400, "A level link leads to another level of the same location."]);

      const down = (await draw({ kind: "link", level: t.ground.id, a: { x: 5, y: 5 }, b: { x: 10, y: 10 }, leadsTo: t.cellar.id })).body as Structure;
      assert.deepEqual([down.leadsToName, down.linkBack], ["Cellar", false]);
      await draw({ kind: "link", level: t.cellar.id, a: { x: 40, y: 40 }, b: { x: 45, y: 45 }, leadsTo: t.ground.id });
      assert.equal(((await t.call(`${t.at}/structures/${down.id}`, t.loren)).body as Structure).linkBack, true);

      const broken = await t.call(`${t.at}/structures/${wall.body.id}/break`, t.loren, { method: "POST", ifMatch: wall.body.revision, json: { at: { x: 12, y: 1 } } });
      assert.equal(broken.status, 201, JSON.stringify(broken.body));
      const { kept, made } = broken.body as BrokenStructure;
      assert.deepEqual([kept.fields.a, kept.fields.b, made.fields.a, made.fields.b, made.fields.kind], [{ x: 0, y: 0 }, { x: 12, y: 0 }, { x: 12, y: 0 }, { x: 20, y: 0 }, "wall"]);
      const atEnd = await t.call(`${t.at}/structures/${made.id}/break`, t.loren, { method: "POST", ifMatch: made.revision, json: { at: { x: 20, y: 0 } } });
      assert.deepEqual([atEnd.status, atEnd.body.message], [400, "Break a line somewhere along it, not at an end."]);
      const opened = await t.call(`${t.at}/structures/${door.id}`, t.loren, { method: "PATCH", ifMatch: door.revision, json: { fields: { open: true, locked: false, b: { x: 26, y: 0 } } } });
      assert.deepEqual([opened.status, opened.body.fields.open, opened.body.fields.b], [200, true, { x: 26, y: 0 }]);

      const onGround = ((await t.call(`${t.at}/levels/${t.ground.id}/structures`, t.loren)).body as Structure[]).map((x) => x.fields.kind).sort();
      assert.deepEqual(onGround, ["door", "link", "wall", "wall"]);
      const cellarBusy = await t.call(`${t.at}/levels/${t.cellar.id}`, t.loren, { method: "DELETE", ifMatch: t.cellar.revision });
      assert.deepEqual([cellarBusy.status, cellarBusy.body.message], [400, "Cellar can't be removed yet: it still has a wall, door, window or level link on it: remove it first."]);
      assert.equal((await t.call(`${t.at}/levels/${t.cellar.id}/structures`, t.loren, { method: "DELETE" })).status, 204);
      const leadsHere = await t.call(`${t.at}/levels/${t.cellar.id}`, t.loren, { method: "DELETE", ifMatch: t.cellar.revision });
      assert.deepEqual([leadsHere.status, leadsHere.body.message], [400, "Cellar can't be removed yet: a level link leads to it from other levels: remove or change it first."]);
      assert.equal((await t.call(`${t.at}/levels/${t.ground.id}/structures`, t.loren, { method: "DELETE" })).status, 204);
      assert.equal((await t.call(`${t.at}/levels/${t.cellar.id}`, t.loren, { method: "DELETE", ifMatch: t.cellar.revision })).status, 204);
    } finally {
      await t.app.close();
    }
  });

  test(`${where}: a campaign opens a world door and gives it back, draws its own wall; a run reads them and can't change them`, async () => {
    const t = await inn();
    try {
      const door = (await t.call(`${t.at}/structures`, t.loren, { method: "POST", json: { fields: { kind: "door", level: t.ground.id, a: { x: 0, y: 0 }, b: { x: 5, y: 0 } } } })).body as Structure;
      await t.call(`${t.at}/versions`, t.loren, { method: "POST", json: {} });
      const c = (await t.call(`${t.at}/campaigns`, t.loren, { method: "POST", json: { name: "C" } })).body.id as string;
      const at = `${t.at}/campaigns/${c}`;
      const here = (await t.call(`${at}/structures/${door.id}`, t.loren)).body as Structure;
      const opened = await t.call(`${at}/structures/${door.id}`, t.loren, { method: "PATCH", ifMatch: here.revision, json: { fields: { open: true } } });
      assert.deepEqual([opened.status, opened.body.fields.open, opened.body.origin], [200, true, "changed-here"]);
      assert.equal(((await t.call(`${t.at}/structures/${door.id}`, t.loren)).body as Structure).fields.open, false);
      const back = await t.call(`${at}/structures/${door.id}/overlay`, t.loren, { method: "DELETE", ifMatch: opened.body.revision });
      assert.deepEqual([back.status, back.body.fields.open, back.body.origin], [200, false, "world"]);
      const own = await t.call(`${at}/structures`, t.loren, { method: "POST", json: { fields: { kind: "window", level: t.ground.id, a: { x: 10, y: 0 }, b: { x: 14, y: 0 } } } });
      assert.deepEqual([own.status, own.body.origin], [201, "campaign"]);

      await t.call(`${at}/versions`, t.loren, { method: "POST", json: {} });
      const r = (await t.call(`${at}/runs`, t.loren, { method: "POST", json: { name: "Session 1" } })).body.id as string;
      const inRun = await t.call(`${at}/runs/${r}/levels/${t.ground.id}/structures`, t.loren);
      assert.deepEqual([inRun.status, (inRun.body as Structure[]).map((x) => x.fields.kind).sort()], [200, ["door", "window"]]);
      const write = await t.call(`${at}/runs/${r}/structures`, t.loren, { method: "POST", json: { fields: { kind: "wall", level: t.ground.id, a: { x: 0, y: 9 }, b: { x: 5, y: 9 } } } });
      assert.notEqual(write.status, 201);
    } finally {
      await t.app.close();
    }
  });
}
