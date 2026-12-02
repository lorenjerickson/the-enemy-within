import { unequipped, type Equipment } from "@tew/engine/catalog";
import { withLifecycleDefaults } from "@tew/engine/effects";
import { db } from "@/lib/db/connection";
import { addEffectInstance, getStandingUses } from "@/lib/db/effects";
import { getEffectDef } from "@/lib/db/effectCatalog";

/**
 * Items leaving their slots (E6-5): each effect an item granted whose grant says "runs" goes on these tokens (a
 * character's, or a creature's own), counting down its own duration from now. Those that say "ends" just stop
 * applying (they were never on the token). Returns the effects put on, by name.
 */
export function afterUnequipping(tokenIds: number[], before: Equipment, after: Equipment): string[] {
  const put: string[] = [];
  for (const itemId of unequipped(before, after))
    for (const u of getStandingUses({ item_id: itemId })) {
      if (u.whenEnds !== "runs") continue;
      const e = u.copy ?? getEffectDef(u.id);
      if (!e) continue;
      for (const tokenId of tokenIds) {
        const levelId = db.prepare<[number], { level_id: number }>("SELECT level_id FROM map_tokens WHERE id = ?").get(tokenId)?.level_id;
        if (levelId !== undefined && addEffectInstance(levelId, tokenId, withLifecycleDefaults(e), null)) put.push(e.name);
      }
    }
  return put;
}

/** A character's tokens (the ones its unequipped items' effects go on). */
export const tokensOfCharacter = (characterId: number): number[] =>
  db.prepare<[number], { id: number }>("SELECT id FROM map_tokens WHERE character_id = ?").all(characterId).map((r) => r.id);
