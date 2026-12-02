import { currentScope, services } from "@/lib/services";

/** The creature every player character is based on: the one named Human. */
export function findHuman() {
  return services.creatureKinds.creatureKinds(currentScope()).find((x) => x.name.trim().toLowerCase() === "human");
}
