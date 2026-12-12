/** The F1 contracts against the in-memory repositories; packages/db runs the same against PostgreSQL. */
import type { MakeVersions as Make } from "../src/contracts/f1.ts";
import { versionsAndPinsContract } from "../src/contracts/f1.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: Make = async () => ({ ...inMemoryRepositories(), close: async () => {} });
versionsAndPinsContract(make);
