/** The F2b contracts against the in-memory repositories; packages/db runs the same against PostgreSQL. */
import type { MakeActions as Make } from "../src/contracts/f2b.ts";
import { actionsContract } from "../src/contracts/f2b.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: Make = async () => ({ ...inMemoryRepositories(), close: async () => {} });
actionsContract(make);
