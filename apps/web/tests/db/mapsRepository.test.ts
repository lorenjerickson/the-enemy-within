import { mapsContract } from "@tew/services/contracts/maps";
import { SINGLE } from "@tew/services/scope";
import { sqliteMaps } from "@/lib/db/mapsRepository";

mapsContract("SQLite maps", () => sqliteMaps, SINGLE);
