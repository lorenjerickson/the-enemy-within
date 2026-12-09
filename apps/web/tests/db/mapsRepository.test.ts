import { mapsContract } from "@tew/services/contracts/maps";
import { sqliteMaps } from "@/lib/db/mapsRepository";
import { RUN } from "./seed";

mapsContract("SQLite maps", () => sqliteMaps, RUN);
