/** The F2b contracts against PostgreSQL, on a fresh database; services runs the same in memory. */
import type { MakeActions as Make } from "@wanderlust/services/contracts/f2b";
import { actionsContract } from "@wanderlust/services/contracts/f2b";
import { postgresRepositories } from "../src/repositories.ts";
import { freshDatabase } from "./fresh.ts";

const make: Make = async () => {
  const db = await freshDatabase();
  return { ...postgresRepositories(db.pool), close: () => db.drop() };
};
actionsContract(make);
