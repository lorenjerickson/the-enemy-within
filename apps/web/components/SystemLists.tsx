"use client";
import { createContext, useContext, type ReactNode } from "react";
import type { WorldLists } from "@wanderlust/contracts";
import { DAMAGE_TYPES, DURATION_UNITS } from "@wanderlust/engine/actions";
import { MODIFIER_TARGET_GROUPS } from "@wanderlust/engine/modifiers";

/** Turn of the Century's lists, for a page with no world (every world plays on it until sharing, V8). */
const FALLBACK: WorldLists = {
  damageTypes: [...DAMAGE_TYPES],
  durations: DURATION_UNITS.filter(Boolean),
  modifierTargets: MODIFIER_TARGET_GROUPS.map(([g, opts]) => [g, opts.map(([v, l]) => [v, l] as [string, string])]),
};
const Lists = createContext<WorldLists>(FALLBACK);

/** V3b: what the GM's editors choose from, from the world's system (damage types, durations, what modifiers change). */
export function SystemListsProvider({ lists, children }: { lists: WorldLists | null; children: ReactNode }) {
  return <Lists.Provider value={lists ?? FALLBACK}>{children}</Lists.Provider>;
}
export const useSystemLists = () => useContext(Lists);
