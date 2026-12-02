import { test } from "node:test";
import assert from "node:assert/strict";
import type { ItemId } from "@tew/domain";
import { actionsService } from "../src/actions.ts";
import type { ActionFields } from "../src/catalog.ts";
import { SINGLE } from "../src/scope.ts";
import { memoryActions } from "./memoryCatalog.ts";

const world = { worldId: SINGLE.worldId };

test("actions are kept by grantor: added, saved, listed by name and removed", () => {
  const s = actionsService(memoryActions()), lamp = { kind: "item" as const, id: 3 as ItemId }, axe = { kind: "item" as const, id: 4 as ItemId };
  const fields = { name: "Shine", description: "" } as unknown as ActionFields;
  const id = s.save(world, null, lamp, fields);
  s.save(world, null, lamp, { ...fields, name: "Dim" });
  s.save(world, null, axe, { ...fields, name: "Chop" });
  assert.deepEqual(s.actions(world, lamp).map((a) => a.name), ["Dim", "Shine"]);
  s.remove(world, id);
  assert.deepEqual(s.actions(world, lamp).map((a) => a.name), ["Dim"]);
});
