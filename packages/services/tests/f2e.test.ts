/** The F2e contracts against the in-memory repositories; packages/db runs the same against PostgreSQL. */
import type { MakeProfessions as Make } from "../src/contracts/f2e.ts";
import { professionsContract } from "../src/contracts/f2e.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: Make = async () => ({ ...inMemoryRepositories(), close: async () => {} });
professionsContract(make);
