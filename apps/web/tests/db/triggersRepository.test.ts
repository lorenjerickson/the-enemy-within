import { triggersContract } from "@tew/services/contracts/triggers";
import { SINGLE } from "@tew/services/scope";
import { sqliteMaps } from "@/lib/db/mapsRepository";
import { sqliteTriggers } from "@/lib/db/triggersRepository";

const level = () => sqliteMaps.addLevel(SINGLE, sqliteMaps.saveLocation(SINGLE, null, { parentId: null, name: "Triggers contract", description: "" }), "Floor");
triggersContract("SQLite triggers", () => sqliteTriggers, SINGLE, level);
