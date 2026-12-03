import { structuresContract } from "@tew/services/contracts/structures";
import { SINGLE } from "@tew/services/scope";
import { sqliteMaps } from "@/lib/db/mapsRepository";
import { sqliteStructures, testAsset } from "@/lib/db/structuresRepository";

const level = () => sqliteMaps.addLevel(SINGLE, sqliteMaps.saveLocation(SINGLE, null, { parentId: null, name: "Structures contract", description: "" }), "Floor");
structuresContract("SQLite structures", () => sqliteStructures, SINGLE, level, testAsset);
