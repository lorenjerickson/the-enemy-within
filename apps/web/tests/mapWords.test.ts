import { test } from "node:test";
import assert from "node:assert/strict";
import { GM_NO_MAP, PLAYER_NO_MAP, clampZoom, panHint, zoomLabel } from "../lib/mapWords.ts";

test("F6P4: the old play map's words and zoom limits", () => {
  assert.equal(GM_NO_MAP, "No current map: mark the party start area on a level in the campaign's Maps, publish a version and update the run to it.");
  assert.equal(PLAYER_NO_MAP, "The session has begun. The GM is placing you on the map…");
  assert.deepEqual([clampZoom(0.1), clampZoom(2), clampZoom(20)], [0.25, 2, 8]);
  assert.deepEqual([zoomLabel(1), zoomLabel(0.25), zoomLabel(1.234)], ["100%", "25%", "123%"]);
  assert.deepEqual([panHint(false), panHint(true)], ["Scroll to zoom · drag to pan", "Scroll to zoom · right-drag to pan"]);
});
