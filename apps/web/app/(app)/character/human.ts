import { getCreatureKind, listCreatureKinds } from "@/lib/db/catalog";

/** The creature every player character is based on: the one named Human. */
export function findHuman() {
  const c = listCreatureKinds().find((x) => x.name.trim().toLowerCase() === "human");
  return c && getCreatureKind(c.id);
}
