import { hazardsContract } from "@tew/services/contracts/hazards";
import { sqliteMaps } from "@/lib/db/mapsRepository";
import { sqliteHazards } from "@/lib/db/hazardsRepository";
import { RUN } from "./seed";

const level = () => sqliteMaps.addLevel(RUN, sqliteMaps.saveLocation(RUN, null, { parentId: null, name: "Hazards contract", description: "" }), "Floor");
hazardsContract("SQLite hazards", () => sqliteHazards, RUN, level);
