/**
 * SYS2b: a system's equipment rules in gear's terms, for any host (the API, and the browser's gear panel, which answers
 * at once): why an item can't go somewhere (the system's gear.place rule, its refusal words), and a stack that holds too
 * many. The host's platform must give possession's functions (gear.ts `possession`).
 */
import type { GearItem, GearRules } from "../gear.ts";
import type { loadSystem } from "./interpreter.ts";

export function equipmentRules(sys: ReturnType<typeof loadSystem>): GearRules {
  return {
    whyNot: (gear, slots, items, item, count, target, from) =>
      sys.handle({ type: "ItemPlaceAsked", gear, slots, items, item, count, target, from: from ?? null }).rejected?.say ?? null,
    tooBig: (item: GearItem, count: number) => (sys.formula("stackTooBig")(item, count) as string | null) ?? null,
  };
}
