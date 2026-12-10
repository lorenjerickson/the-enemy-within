import { test } from "node:test";
import assert from "node:assert/strict";
import { ArtifactFields, ArtifactId, identityIn } from "../src/index.ts";

const id = "01938a4e-7c1f-7a3b-9d2e-4f5a6b7c8d9e";

test("identities are UUIDv7: other UUIDs and numbers are refused", () => {
  assert.ok(ArtifactId.safeParse(id).success);
  assert.ok(!ArtifactId.safeParse("6f1c2a9e-1b2c-4d3e-8f90-123456789abc").success); // v4
  assert.ok(!ArtifactId.safeParse(7).success);
});

test("fields hold values and shapes, never another artifact's identity (D14a)", () => {
  assert.ok(ArtifactFields.safeParse({ name: "Rusty dagger", weight: 1, damage: { dice: "1d4", type: "piercing" } }).success);
  assert.equal(identityIn({ name: "x", grantedBy: id }), ".grantedBy");
  assert.equal(identityIn({ actions: [{ ref: id }] }), ".actions[0].ref");
  assert.equal(identityIn({ [id]: true }), `.${id}`);
  const refused = ArtifactFields.safeParse({ name: "Sword", container: id });
  assert.ok(!refused.success);
  assert.match(refused.error.issues[0]!.message, /references are links/);
});
