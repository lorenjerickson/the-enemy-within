/** The F3a contracts against the in-memory repositories; packages/db runs the same against PostgreSQL. */
import type { MakeCharacters as Make } from "../src/contracts/f3a.ts";
import { charactersContract } from "../src/contracts/f3a.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: Make = async () => ({ ...inMemoryRepositories(), close: async () => {} });
charactersContract(make);
