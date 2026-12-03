import { hazardsContract } from "@tew/services/contracts/hazards";
import { SINGLE } from "@tew/services/scope";
import { sqliteMaps } from "@/lib/db/mapsRepository";
import { sqliteHazards } from "@/lib/db/hazardsRepository";

const level = () => sqliteMaps.addLevel(SINGLE, sqliteMaps.saveLocation(SINGLE, null, { parentId: null, name: "Hazards contract", description: "" }), "Floor");
hazardsContract("SQLite hazards", () => sqliteHazards, SINGLE, level);
