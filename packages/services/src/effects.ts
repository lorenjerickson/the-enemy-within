import type { AuthoringRepository, FoldedArtifact } from "./authoring.ts";
import type { ScopesRepository } from "./scopes.ts";
import type { WorldScope } from "./scope.ts";
import { STARTER_EFFECTS } from "@wanderlust/engine/starterEffects";

/**
 * F2a: gives a world the starter library once (Loren, 2026-12-12: no built-in effects; the common conditions are
 * ordinary effects the GM changes, copies or deletes). The world claims it first, so it happens once however many
 * screens ask at the same time, and a world whose GM has deleted them doesn't get them back. Returns the effects made
 * (none if the world had the library already).
 */
export async function ensureStarterEffects(repos: { scopes: ScopesRepository; authoring: AuthoringRepository }, world: WorldScope): Promise<FoldedArtifact[]> {
  if (!(await repos.scopes.claimStarterEffects(world))) return [];
  const made: FoldedArtifact[] = [];
  for (const e of STARTER_EFFECTS) made.push(await repos.authoring.create(world, { kind: "effect", fields: { ...e } }));
  return made;
}
