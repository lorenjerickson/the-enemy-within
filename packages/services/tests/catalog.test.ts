import { creatureKindsContract, itemsContract } from "../src/contracts/catalog.ts";
import { SINGLE } from "../src/scope.ts";
import { memoryCreatureKinds, memoryItems } from "./memoryCatalog.ts";

itemsContract("memory items", memoryItems, { worldId: SINGLE.worldId });
creatureKindsContract("memory creature kinds", memoryCreatureKinds, { worldId: SINGLE.worldId });
