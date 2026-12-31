"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { alphabetical, type WorldLists } from "@wanderlust/contracts";
import { DAMAGE_TYPES, DURATION_UNITS } from "@wanderlust/engine/actions";
import { MODIFIER_TARGET_GROUPS } from "@wanderlust/engine/modifiers";

/** One token's space, in feet, where the system doesn't say (Loren, 2026-12-21: "the space a token should take up (5 ft)"). */
const TOKEN_FEET = 5;

/** Turn of the Century's lists, for a page with no world (every world plays on it until sharing, V8). */
const FALLBACK: WorldLists = {
  damageTypes: [...DAMAGE_TYPES],
  durations: DURATION_UNITS.filter(Boolean),
  modifierTargets: MODIFIER_TARGET_GROUPS.map(([g, opts]) => [g, opts.map(([v, l]) => [v, l] as [string, string])]),
  measurement: { measures: "imperial", unit: "ft", weightUnit: "lb", tokenSpace: TOKEN_FEET },
};
const Lists = createContext<WorldLists>(FALLBACK);

/** V3b: what the GM's editors choose from, from the world's system (damage types, durations, what modifiers change). */
export function SystemListsProvider({ lists, children }: { lists: WorldLists | null; children: ReactNode }) {
  const of = lists ?? FALLBACK;
  // What modifiers change is shown by name in each of its groups.
  const shown = useMemo(() => ({ ...of, modifierTargets: of.modifierTargets.map(([group, opts]): typeof of.modifierTargets[number] => [group, alphabetical(opts, ([, label]) => label)]) }), [of]);
  return <Lists.Provider value={shown}>{children}</Lists.Provider>;
}
export const useSystemLists = () => useContext(Lists);
/** V4a: one token's space and its unit, from the world's system (the map's scale step asks for it). Unset reads the platform's 5 ft only where no world is known. */
export function useTokenSpace() {
  const m = useContext(Lists).measurement;
  const space = m.tokenSpace ?? TOKEN_FEET;
  return { space, unit: m.unit, words: `${Math.round(space * 10) / 10} ${m.unit}` };
}
/** V4a: one token's space in the world's system's words ("5 ft"), for a page drawn on the server. */
export function TokenSpaceWords() { return <>{useTokenSpace().words}</>; }
