import { mapThingsContract } from "@tew/services/contracts/mapThings";
import { sqliteMaps } from "@/lib/db/mapsRepository";
import { sqliteMapThings } from "@/lib/db/mapThingsRepository";
import { RUN } from "./seed";

const level = () => sqliteMaps.addLevel(RUN, sqliteMaps.saveLocation(RUN, null, { parentId: null, name: "Map things contract", description: "" }), "Floor");
mapThingsContract("SQLite map things", () => sqliteMapThings, RUN, level);
