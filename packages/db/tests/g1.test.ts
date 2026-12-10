/** The G1 contracts against PostgreSQL (G1 task 12), on a fresh database for this run; services runs the same in memory. */
import { accountsContract, authoringContract, scopesContract, type Make } from "@wanderlust/services/contracts/g1";
import { postgresRepositories } from "../src/repositories.ts";
import { freshDatabase } from "./fresh.ts";

const make: Make = async () => {
  const db = await freshDatabase();
  return { ...postgresRepositories(db.pool), close: () => db.drop() };
};
accountsContract(make);
scopesContract(make);
authoringContract(make);
