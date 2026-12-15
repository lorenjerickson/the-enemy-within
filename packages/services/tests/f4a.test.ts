/** The F4a contracts against the in-memory repositories; packages/db runs the same against PostgreSQL. */
import type { MakeMaps as Make } from "../src/contracts/f4a.ts";
import { mapsContract } from "../src/contracts/f4a.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: Make = async () => ({ ...inMemoryRepositories(), close: async () => {} });
mapsContract(make);
