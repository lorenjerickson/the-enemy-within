/** The F2f contracts against the in-memory repositories; packages/db runs the same against PostgreSQL. */
import type { MakeScripts as Make } from "../src/contracts/f2f.ts";
import { scriptsContract } from "../src/contracts/f2f.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: Make = async () => ({ ...inMemoryRepositories(), close: async () => {} });
scriptsContract(make);
