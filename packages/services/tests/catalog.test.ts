import type { CreatureKindId, ItemId, RankId } from "@tew/domain";
import { actionsContract, effectsContract, creatureKindsContract, itemsContract, professionsContract, rankGrantsContract } from "../src/contracts/catalog.ts";
import { SINGLE } from "../src/scope.ts";
import { memoryActions, memoryEffects, memoryCreatureKinds, memoryItems, memoryProfessions, memoryRankGrants } from "./memoryCatalog.ts";

itemsContract("memory items", memoryItems, { worldId: SINGLE.worldId });
creatureKindsContract("memory creature kinds", memoryCreatureKinds, { worldId: SINGLE.worldId });
professionsContract("memory professions", memoryProfessions, { worldId: SINGLE.worldId });

const world = { worldId: SINGLE.worldId }, shared = memoryItems();
let n = 0;
const item = (name: string) => shared.saveItem(world, null, {
  name, description: "", image: null, type: "tool", weight: 0, value: 0, rarity: "common", durability: 100, defense: null, damage: null,
  attack: null, maxStack: null, capacity: null, slots: [], rangeFt: 5, hands: 0,
});
rankGrantsContract("memory rank grants", () => memoryRankGrants(shared), world, () => ({ rank: ++n as RankId, badge: item(`Badge ${n}`), notebook: item(`Notebook ${n}`) }));
actionsContract("memory actions", memoryActions, world, () => ({ rank: ++n as RankId, item: ++n as ItemId, creatureKind: ++n as CreatureKindId }));
effectsContract("memory effects", memoryEffects, world);
