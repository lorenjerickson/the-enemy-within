import { test } from "node:test";
import assert from "node:assert/strict";
import type { MapRepository } from "../maps.ts";
import type { CampaignScope } from "../scope.ts";

/** What every MapRepository must do, whatever stores it. Call it with a fresh repository (its locations are its own). */
export function mapsContract(name: string, repo: () => MapRepository, scope: CampaignScope): void {
  test(`${name}: locations come back as saved, parents before their children, with the world`, () => {
    const r = repo();
    const town = r.saveLocation(scope, null, { parentId: null, name: "Zed town", description: "" });
    const inn = r.saveLocation(scope, null, { parentId: town, name: "Anchor inn", description: "rooms" });
    r.saveLocation(scope, inn, { parentId: town, name: "Anchor Inn", description: "rooms upstairs" });
    const mine = r.locations(scope).filter((l) => l.id === town || l.id === inn);
    assert.deepEqual(mine.map((l) => [l.name, l.parentId]), [["Zed town", null], ["Anchor Inn", town]]);
    assert.equal(r.location(scope, inn)?.worldId, scope.worldId);
  });

  test(`${name}: a location always has a level; new ones go on top; settings and hidden layers are kept`, () => {
    const r = repo();
    const at = r.saveLocation(scope, null, { parentId: null, name: "Cellar house", description: "" });
    assert.deepEqual(r.levels(scope, at).map((l) => l.name), ["Ground"]);
    const up = r.addLevel(scope, at, "Attic");
    assert.deepEqual(r.levels(scope, at).map((l) => l.name), ["Attic", "Ground"]);
    r.saveLevelSettings(scope, up, { illumination: 0.25, figureHeight: 2, hideWalls: true });
    r.setLayerHidden(scope, up, "notes", true);
    const attic = r.levels(scope, at)[0];
    assert.deepEqual(r.level(scope, up), attic, "one level by its id");
    assert.deepEqual([attic.illumination, attic.figureHeight, attic.hideWalls, attic.hidden, attic.locationId], [0.25, 2, true, ["notes"], at]);
    r.setLayerHidden(scope, up, "notes", false);
    r.removeLevel(scope, r.levels(scope, at)[1].id);
    assert.deepEqual(r.levels(scope, at).map((l) => [l.name, l.hidden]), [["Attic", []]]);
  });

  test(`${name}: where the party starts, and the level the GM chose, are kept and cleared`, () => {
    const r = repo();
    const at = r.saveLocation(scope, null, { parentId: null, name: "Docks", description: "" }), level = r.levels(scope, at)[0].id;
    r.savePartyStart(scope, { levelId: level, x: 1, y: 2, w: 3, h: 1 });
    assert.deepEqual(r.partyStart(scope), { levelId: level, x: 1, y: 2, w: 3, h: 1 });
    r.savePartyStart(scope, null);
    assert.equal(r.partyStart(scope), undefined);
    r.setGmViewLevel(scope, level);
    assert.equal(r.gmViewLevel(scope), level);
    r.setGmViewLevel(scope, null);
    assert.equal(r.gmViewLevel(scope), undefined);
  });
}

