/** The F3c contracts (campaign players) against the in-memory repositories; packages/db runs the same against PostgreSQL. */
import type { Make } from "../src/contracts/g1.ts";
import { campaignPlayersContract, playerCharacterContract, runCharactersContract } from "../src/contracts/f3c.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: Make = async () => ({ ...inMemoryRepositories(), close: async () => {} });
campaignPlayersContract(make);
playerCharacterContract(make);
runCharactersContract(make as never);
