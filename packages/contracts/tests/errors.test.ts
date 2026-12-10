import { test } from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "../src/index.ts";

test("each kind of error parses, and an unknown kind doesn't", () => {
  assert.ok(ApiError.safeParse({ error: "refused", reason: "out-of-reach", message: "Too far away." }).success);
  assert.ok(ApiError.safeParse({ error: "conflict", message: "Someone else saved first.", current: 4 }).success);
  assert.ok(ApiError.safeParse({ error: "busy", message: "Try again shortly.", retryAfterSeconds: 2 }).success);
  assert.ok(!ApiError.safeParse({ error: "oops", message: "?" }).success);
  assert.ok(!ApiError.safeParse({ error: "busy", message: "no retry time" }).success);
});
