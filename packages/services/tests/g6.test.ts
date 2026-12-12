/** The G6 media store contract against the in-memory repositories; packages/db runs the same against PostgreSQL. */
import { mediaStoreContract, type MakeMedia } from "../src/contracts/g6.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: MakeMedia = async () => ({ ...inMemoryRepositories(), close: async () => {} });
mediaStoreContract(make);
