import { test } from "node:test";
import assert from "node:assert/strict";
import { WorldId } from "@tew/domain";

test("the app reaches the domain package (@tew/domain)", () => {
  assert.equal(WorldId.parse(1), 1);
});
