import { test } from "node:test";
import assert from "node:assert/strict";
import { shortestPath } from "@wanderlust/engine/movement";
import { insidePolygon } from "@wanderlust/engine/visibility";
import { WALK_WORDS, edgesOf, speedsOf, walkBlockersOn } from "../src/f6b.sight.ts";
import { theSystem } from "../src/system.ts";

const L = "level-1";
const part = (fields: Record<string, unknown>, level = L) => ({ fields, links: [{ kind: "level", to: level }] });
function repos(parts: Record<string, unknown[]>, creatures: Record<string, unknown> = {}) {
  return {
    scopes: { world: async () => ({ gmUserId: "gm", systemId: theSystem.id }) },
    authoring: {
      list: async (_s: unknown, kind: string) => parts[kind] ?? [],
      get: async (_s: unknown, kind: string, id: string) => (kind === "creature" ? (creatures[id] ? { fields: creatures[id], links: [] } : null) : null),
    },
  } as never;
}
const scope = {} as never;

test("F6P5: windows, Impassable places and (for non-swimmers) Deep ones block walking; sight lines don't change", async () => {
  const r = repos({
    structure: [part({ kind: "window", a: { x: 10, y: -50 }, b: { x: 10, y: 50 } }), part({ kind: "door", a: { x: 0, y: 0 }, b: { x: 0, y: 5 }, open: true }),
      part({ kind: "wall", a: { x: 0, y: 0 }, b: { x: 5, y: 0 } }, "other-level")],
    terrain: [part({ shape: { kind: "rect", a: { x: 20, y: 0 }, b: { x: 30, y: 10 } }, traits: ["impassable"] }), part({ shape: { kind: "rect", a: { x: 40, y: 0 }, b: { x: 50, y: 10 } }, traits: ["deep"] }),
      part({ shape: { kind: "rect", a: { x: 60, y: 0 }, b: { x: 70, y: 10 } }, traits: ["difficult"] })],
    hazard: [part({ shape: { kind: "circle", at: { x: 100, y: 0 }, radius: 5 }, traits: ["impassable"], start: "active" }),
      part({ shape: { kind: "circle", at: { x: 200, y: 0 }, radius: 5 }, traits: ["impassable"], start: "dormant" })],
  });
  const dry = await walkBlockersOn(r, scope, L, false);
  // The window, the Impassable rect (4), the Deep rect (4) and the active hazard (24): not the open door, the other
  // level's wall, the difficult ground or the dormant hazard (F6d, F6e).
  assert.equal(dry.length, 1 + 4 + 4 + 24);
  assert.equal((await walkBlockersOn(r, scope, L, true)).length, 1 + 4 + 24, "a swimmer crosses Deep water");
  assert.ok((shortestPath({ x: 0, y: 0 }, { x: 20, y: 0 }, [{ a: { x: 10, y: -50 }, b: { x: 10, y: 50 } }], () => true)?.length ?? 0) > 2, "a window is walked around");
  assert.deepEqual([edgesOf({ kind: "line", a: { x: 0, y: 0 }, b: { x: 5, y: 5 } }).length, edgesOf({ kind: "thing", at: { x: 0, y: 0 } }).length], [1, 0]);
});

test("F6P5: a route keeps to what the walker sees: none through unseen space", () => {
  // A wall between them, with a gap round its south end that only unseen ground reaches.
  const wall = [{ a: { x: 10, y: -40 }, b: { x: 10, y: 20 } }];
  const seen = [{ x: -30, y: -30 }, { x: 30, y: -30 }, { x: 30, y: 0 }, { x: -30, y: 0 }]; // only the north half is seen
  assert.equal(shortestPath({ x: 0, y: -10 }, { x: 20, y: -10 }, wall, (p) => insidePolygon(p, seen)), null, "the way round is in unseen ground");
  assert.ok(shortestPath({ x: 0, y: -10 }, { x: 20, y: -10 }, wall, () => true), "with all of it seen, it goes round");
});

test("F6P5: speeds from the creature, the old refusal words", async () => {
  const t = (id: string) => ({ id: "t", of: { kind: "creature", id }, level: L, at: { x: 0, y: 0 } }) as never;
  const r = repos({}, { walker: { movement: { walking: { value: 30, dist: "ft", per: "round" } } }, runner: { movement: { walking: { value: 5, dist: "ft", per: "s" }, running: { value: 12, dist: "ft", per: "s" }, swimming: { value: 2, dist: "ft", per: "s" } } } });
  assert.deepEqual(await speedsOf(r, scope, t("walker")), { walking: 5, running: 0, swimming: 0 }, "no running speed: Run is refused");
  assert.deepEqual(await speedsOf(r, scope, t("runner")), { walking: 5, running: 12, swimming: 2 });
  assert.deepEqual(await speedsOf(r, scope, t("none")), { walking: 5, running: 10, swimming: 0 }, "no creature: 5 and 10 ft/s");
  assert.deepEqual(WALK_WORDS, {
    noSession: "Only during a session", notOnMap: "You're not on the map yet", unseen: "You haven't seen that spot",
    noRoute: "You can't get there",
  });
  assert.deepEqual(theSystem.walkWords(), { cantMove: "You can't move", cantRun: "You can't run" }, "the system's own words");
});
