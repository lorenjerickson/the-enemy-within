/** The F1 contracts against PostgreSQL, on a fresh database; services runs the same in memory. */
import type { MakeVersions as Make } from "@wanderlust/services/contracts/f1";
import { versionsAndPinsContract } from "@wanderlust/services/contracts/f1";
import { postgresRepositories } from "../src/repositories.ts";
import { freshDatabase } from "./fresh.ts";

const make: Make = async () => {
  const db = await freshDatabase();
  return { ...postgresRepositories(db.pool), close: () => db.drop() };
};
versionsAndPinsContract(make);
