/** The F1 contracts against the in-memory repositories; packages/db runs the same against PostgreSQL. */
import type { Make } from "../src/contracts/g1.ts";
import { versionsAndPinsContract } from "../src/contracts/f1.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: Make = async () => ({ ...inMemoryRepositories(), close: async () => {} });
versionsAndPinsContract(make);
