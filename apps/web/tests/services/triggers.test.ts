import { test } from "node:test";
import assert from "node:assert/strict";
import type { LevelId, TriggerId } from "@tew/domain";
import { triggersService, type PlacedTrigger } from "@tew/services/triggers";
import { SINGLE } from "@tew/services/scope";
import { level } from "../db/seed";
import { sqliteTriggers } from "@/lib/db/triggersRepository";


test("a trigger remembers whom it fired for once each; re-arming forgets them; it's named Trigger unless named", () => {
  const triggers = triggersService(sqliteTriggers);
  const id = triggers.addTrigger(SINGLE, level() as LevelId, { shape: "rect", x: 0, y: 0, w: 1, h: 1 });
  assert.equal(triggers.trigger(SINGLE, id)?.name, "Trigger");
  triggers.markFired(SINGLE, id, 7);
  triggers.markFired(SINGLE, id, 7);
  triggers.markFired(SINGLE, id, 8);
  assert.deepEqual(triggers.trigger(SINGLE, id)?.firedFor, [7, 8]);
  triggers.rearm(SINGLE, id);
  assert.deepEqual(triggers.trigger(SINGLE, id)?.firedFor, []);
});
