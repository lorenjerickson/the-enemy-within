/** The F2a contracts against the in-memory repositories; packages/db runs the same against PostgreSQL. */
import type { MakeEffects as Make } from "../src/contracts/f2a.ts";
import { effectsContract } from "../src/contracts/f2a.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: Make = async () => ({ ...inMemoryRepositories(), close: async () => {} });
effectsContract(make);
