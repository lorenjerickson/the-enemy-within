import { hazardsContract } from "@tew/services/contracts/hazards";
import { sqliteMaps } from "@/lib/db/mapsRepository";
import { sqliteHazards } from "@/lib/db/hazardsRepository";
import { sqliteTokens } from "@/lib/db/tokensRepository";
import { creature, RUN } from "./seed";

const level = () => sqliteMaps.addLevel(RUN, sqliteMaps.saveLocation(RUN, null, { parentId: null, name: "Hazards contract", description: "" }), "Floor");
hazardsContract("SQLite hazards", () => sqliteHazards, RUN, level, (l) => sqliteTokens.addToken(RUN, l, { creatureId: creature("Rat") as never }, 0, 0));
