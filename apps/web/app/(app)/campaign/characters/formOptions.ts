import { getRank, listNextRanks, listProfessions, startingRanks } from "@/lib/db/catalog";
import type { ProfessionOption } from "./RankInput";
import { currentScope, services } from "@/lib/services";

/** Items that can go in at least one slot, trimmed for the client form. */
export const equippableItems = () =>
  services.items.items(currentScope())
    .filter((i) => i.slots.length > 0)
    .map(({ id, name, slots, defense, hands }) => ({ id, name, slots, defense, hands }));

/** The rank picked on a character form (or none), checked. */
export function chosenRank(formData: FormData): number | null {
  const id = Number(formData.get("rank_id")) || null;
  if (id !== null && !getRank(id)?.profession_id) throw new Error(`Unknown rank ${id}`);
  return id;
}

/** Professions with their ranks in order (each rank after the one it advances from, `depth` steps in), for the picker. */
export const professionOptions = (): ProfessionOption[] =>
  listProfessions().map((g) => {
    const ranks: ProfessionOption["ranks"] = [];
    const walk = (r: { id: number; name: string }, depth: number) => {
      if (ranks.some((x) => x.id === r.id)) return;
      ranks.push({ id: r.id, name: r.name, depth });
      listNextRanks(r.id).forEach((n) => walk(n, depth + 1));
    };
    startingRanks(g.id).forEach((r) => walk(r, 0));
    return { id: g.id, name: g.name, ranks };
  }).filter((g) => g.ranks.length);
