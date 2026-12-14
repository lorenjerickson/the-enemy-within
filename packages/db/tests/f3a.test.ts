/** The F3a contracts against PostgreSQL, on a fresh database; services runs the same in memory. */
import type { MakeCharacters as Make } from "@wanderlust/services/contracts/f3a";
import { charactersContract } from "@wanderlust/services/contracts/f3a";
import { postgresRepositories } from "../src/repositories.ts";
import { freshDatabase } from "./fresh.ts";

const make: Make = async () => {
  const db = await freshDatabase();
  return { ...postgresRepositories(db.pool), close: () => db.drop() };
};
charactersContract(make);
