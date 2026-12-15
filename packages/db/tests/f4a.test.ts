/** The F4a contracts against PostgreSQL, on a fresh database; services runs the same in memory. */
import type { MakeMaps as Make } from "@wanderlust/services/contracts/f4a";
import { mapsContract } from "@wanderlust/services/contracts/f4a";
import { postgresRepositories } from "../src/repositories.ts";
import { freshDatabase } from "./fresh.ts";

const make: Make = async () => {
  const db = await freshDatabase();
  return { ...postgresRepositories(db.pool), close: () => db.drop() };
};
mapsContract(make);
