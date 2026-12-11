/** The G3 contracts against the in-memory repositories; packages/db runs the same against PostgreSQL. */
import type { Make } from "../src/contracts/g1.ts";
import { authoringScreensContract } from "../src/contracts/g3.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: Make = async () => ({ ...inMemoryRepositories(), close: async () => {} });
authoringScreensContract(make);
