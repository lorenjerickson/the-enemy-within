import { creatureKindsContract, itemsContract, professionsContract } from "../src/contracts/catalog.ts";
import { SINGLE } from "../src/scope.ts";
import { memoryCreatureKinds, memoryItems, memoryProfessions } from "./memoryCatalog.ts";

itemsContract("memory items", memoryItems, { worldId: SINGLE.worldId });
creatureKindsContract("memory creature kinds", memoryCreatureKinds, { worldId: SINGLE.worldId });
professionsContract("memory professions", memoryProfessions, { worldId: SINGLE.worldId });
