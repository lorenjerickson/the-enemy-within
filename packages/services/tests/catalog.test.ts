import { itemsContract } from "../src/contracts/catalog.ts";
import { SINGLE } from "../src/scope.ts";
import { memoryItems } from "./memoryCatalog.ts";

itemsContract("memory items", memoryItems, { worldId: SINGLE.worldId });
