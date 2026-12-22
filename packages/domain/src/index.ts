/**
 * The domain model (productization Phase 1): the game's types as zod schemas, in the game's own language, the
 * contract every tier follows (docs/productization.md). It imports nothing but zod.
 * Ownership: docs/domain-ownership.md (World → Campaign → Story → Discovery).
 */
export * from "./ids.ts";
export * from "./ownership.ts";
export * from "./users.ts";
export * from "./basics.ts";
export * from "./catalog.ts";
export * from "./effects.ts";
export * from "./maps.ts";
export * from "./characters.ts";
export * from "./tokens.ts";
export * from "./hazards.ts";
export * from "./story.ts";
export * from "./sessions.ts";
export * from "./plans.ts";
export * from "./artifacts.ts";
export * from "./spine.ts";
