/** The F2d contracts against PostgreSQL, on a fresh database; services runs the same in memory. */
import type { MakeCreatures as Make } from "@wanderlust/services/contracts/f2d";
import { creaturesContract } from "@wanderlust/services/contracts/f2d";
import { postgresRepositories } from "../src/repositories.ts";
import { freshDatabase } from "./fresh.ts";

const make: Make = async () => {
  const db = await freshDatabase();
  return { ...postgresRepositories(db.pool), close: () => db.drop() };
};
creaturesContract(make);
