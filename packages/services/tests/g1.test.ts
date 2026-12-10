/** The G1 contracts against the in-memory repositories (G1 task 11); packages/db runs the same against PostgreSQL. */
import { accountsContract, authoringContract, scopesContract, type Make } from "../src/contracts/g1.ts";
import { inMemoryRepositories } from "../src/memory.ts";

const make: Make = async () => ({ ...inMemoryRepositories(), close: async () => {} });
accountsContract(make);
scopesContract(make);
authoringContract(make);
