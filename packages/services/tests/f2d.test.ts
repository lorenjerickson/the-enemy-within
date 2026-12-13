/** The F2d contracts against the in-memory repositories; packages/db runs the same against PostgreSQL. */
import type { MakeCreatures as Make } from "../src/contracts/f2d.ts";
import { creaturesContract } from "../src/contracts/f2d.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: Make = async () => ({ ...inMemoryRepositories(), close: async () => {} });
creaturesContract(make);
