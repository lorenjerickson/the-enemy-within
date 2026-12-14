/** The F3c contracts (campaign players) against PostgreSQL, on a fresh database; services runs the same in memory. */
import type { Make } from "@wanderlust/services/contracts/g1";
import { campaignPlayersContract, playerCharacterContract, runCharactersContract } from "@wanderlust/services/contracts/f3c";
import { postgresRepositories } from "../src/repositories.ts";
import { freshDatabase } from "./fresh.ts";

const make: Make = async () => {
  const db = await freshDatabase();
  return { ...postgresRepositories(db.pool), close: () => db.drop() };
};
campaignPlayersContract(make);
playerCharacterContract(make);
runCharactersContract(make as never);
