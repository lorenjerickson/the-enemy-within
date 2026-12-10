import { test } from "node:test";
import assert from "node:assert/strict";
import { u } from "./u.ts";
import { Asset, Level, Location, Structure, StructureState, SecretState } from "../src/index.ts";

test("maps: a world's places and maps, with each campaign's state of them kept apart", () => {
  assert.equal(Location.parse({ id: u(1), worldId: u(1), parentId: null, name: "Whitechapel", description: "" }).parentId, null);
  const level = { id: u(1), locationId: u(1), name: "Ground", position: 0, background: { mode: "color", color: "#2a303c", image: null, fit: "fill", padding: { top: 0, right: 0, bottom: 0, left: 0 } },
    mapImage: { image: null, perspective: "overhead" }, grid: { size: 50, color: "#ffffff", offsetX: 0, offsetY: 0 }, templateColors: { movement: "#3b82f6", aoe: "#ef4444", vision: "#facc15" },
    illumination: 0.4, figureHeight: 2, hideWalls: false, hidden: ["notes"] };
  assert.equal(Level.parse(level).illumination, 0.4);
  assert.equal(Level.safeParse({ ...level, illumination: 2 }).success, false, "light is 0..1");
  const door = Structure.parse({ id: u(9), levelId: u(1), kind: "door", x1: 0, y1: 0, x2: 1, y2: 0, targetLevelId: null, name: "Cellar door", lockDc: 15 });
  assert.equal("open" in door, false, "whether it's open is the campaign's");
  assert.equal(StructureState.parse({ campaignId: u(1), structureId: u(9), open: true, locked: false }).open, true);
  assert.equal(SecretState.parse({ campaignId: u(1), secretId: u(2), revealed: false, discoveryId: u(4) }).discoveryId, u(4));
  assert.equal(Asset.parse({ id: u(5), owner: { kind: "campaign", campaignId: u(1) }, name: "Fog horn", type: "audio", usage: "ambient", url: "/images/x.mp3" }).owner.kind, "campaign");
});
