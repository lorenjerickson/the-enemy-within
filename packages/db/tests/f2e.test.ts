/** The F2e contracts against PostgreSQL, on a fresh database; services runs the same in memory. */
import type { MakeProfessions as Make } from "@wanderlust/services/contracts/f2e";
import { professionsContract } from "@wanderlust/services/contracts/f2e";
import { postgresRepositories } from "../src/repositories.ts";
import { freshDatabase } from "./fresh.ts";

const make: Make = async () => {
  const db = await freshDatabase();
  return { ...postgresRepositories(db.pool), close: () => db.drop() };
};
professionsContract(make);
