/** The F2c contracts against PostgreSQL, on a fresh database; services runs the same in memory. */
import type { MakeItems as Make } from "@wanderlust/services/contracts/f2c";
import { itemCopiesContract } from "@wanderlust/services/contracts/f2c";
import { postgresRepositories } from "../src/repositories.ts";
import { freshDatabase } from "./fresh.ts";

const make: Make = async () => {
  const db = await freshDatabase();
  return { ...postgresRepositories(db.pool), close: () => db.drop() };
};
itemCopiesContract(make);
