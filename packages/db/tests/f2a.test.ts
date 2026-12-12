/** The F2a contracts against PostgreSQL, on a fresh database; services runs the same in memory. */
import type { MakeEffects as Make } from "@wanderlust/services/contracts/f2a";
import { effectsContract } from "@wanderlust/services/contracts/f2a";
import { postgresRepositories } from "../src/repositories.ts";
import { freshDatabase } from "./fresh.ts";

const make: Make = async () => {
  const db = await freshDatabase();
  return { ...postgresRepositories(db.pool), close: () => db.drop() };
};
effectsContract(make);
