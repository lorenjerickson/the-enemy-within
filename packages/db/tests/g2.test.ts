/** The G2 contracts against PostgreSQL, each store a fresh database; services runs the same in memory. */
import type { Make } from "@wanderlust/services/contracts/g1";
import { signInContract, spectatorsContract } from "@wanderlust/services/contracts/g2";
import { postgresRepositories } from "../src/repositories.ts";
import { freshDatabase } from "./fresh.ts";

const make: Make = async () => {
  const db = await freshDatabase();
  return { ...postgresRepositories(db.pool), close: () => db.drop() };
};
signInContract(make);
spectatorsContract(make);
