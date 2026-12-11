/** The G4 run store contract against the in-memory repositories; packages/db runs the same against PostgreSQL. */
import { runStoreContract, type MakeRuns } from "../src/contracts/g4.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: MakeRuns = async () => ({ ...inMemoryRepositories(), close: async () => {} });
runStoreContract(make);
