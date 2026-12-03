import { mapThingsContract } from "@tew/services/contracts/mapThings";
import { SINGLE } from "@tew/services/scope";
import { sqliteMaps } from "@/lib/db/mapsRepository";
import { sqliteMapThings } from "@/lib/db/mapThingsRepository";

const level = () => sqliteMaps.addLevel(SINGLE, sqliteMaps.saveLocation(SINGLE, null, { parentId: null, name: "Map things contract", description: "" }), "Floor");
mapThingsContract("SQLite map things", () => sqliteMapThings, SINGLE, level);
