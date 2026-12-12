/** The F2c contracts against the in-memory repositories; packages/db runs the same against PostgreSQL. */
import type { MakeItems as Make } from "../src/contracts/f2c.ts";
import { itemCopiesContract } from "../src/contracts/f2c.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: Make = async () => ({ ...inMemoryRepositories(), close: async () => {} });
itemCopiesContract(make);
