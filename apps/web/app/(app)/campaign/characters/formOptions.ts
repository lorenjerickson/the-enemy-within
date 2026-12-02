import type { ProfessionOption } from "./RankInput";
import { currentScope, services } from "@/lib/services";
import type { ProfessionId, RankId } from "@tew/domain";

/** Items that can go in at least one slot, trimmed for the client form. */
export const equippableItems = () =>
  services.items.items(currentScope())
    .filter((i) => i.slots.length > 0)
    .map(({ id, name, slots, defense, hands }) => ({ id, name, slots, defense, hands }));

/** The rank picked on a character form (or none), checked. */
export function chosenRank(formData: FormData): number | null {
  const id = Number(formData.get("rank_id")) || null;
  if (id !== null && !services.professions.rank(currentScope(), id as RankId)?.professionId) throw new Error(`Unknown rank ${id}`);
  return id;
}

/** Professions with their ranks in order (each rank after the one it advances from, `depth` steps in), for the picker. */
export const professionOptions = (): ProfessionOption[] =>
  services.professions.professions(currentScope()).map((g) => {
    const ranks: ProfessionOption["ranks"] = [];
    const walk = (r: { id: number; name: string }, depth: number) => {
      if (ranks.some((x) => x.id === r.id)) return;
      ranks.push({ id: r.id, name: r.name, depth });
      services.professions.nextRanks(currentScope(), r.id as RankId).forEach((n) => walk(n, depth + 1));
    };
    services.professions.startingRanks(currentScope(), g.id as ProfessionId).forEach((r) => walk(r, 0));
    return { id: g.id, name: g.name, ranks };
  }).filter((g) => g.ranks.length);
