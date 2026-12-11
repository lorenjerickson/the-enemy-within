/** The G2 contracts against the in-memory repositories; packages/db runs the same against PostgreSQL. */
import type { Make } from "../src/contracts/g1.ts";
import { signInContract, spectatorsContract } from "../src/contracts/g2.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: Make = async () => ({ ...inMemoryRepositories(), close: async () => {} });
signInContract(make);
spectatorsContract(make);
