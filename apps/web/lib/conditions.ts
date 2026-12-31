import { goesAs, isPiece, itemType } from "@wanderlust/contracts/diagram";
import type { Diagram } from "@wanderlust/contracts";
import { inArea, type AreaAt } from "@wanderlust/engine/aoe";
import type { Point } from "@wanderlust/engine/visibility";
import type { Card, Row } from "./diagram-types";

export type Definition = NonNullable<Diagram["conditions"]>[number];

export function defineCondition(name: string, negate = false): Definition {
  return {
    id: crypto.randomUUID(), name: name.trim(),
    parameters: { creature: "Creature", area: "Area" },
    test: { operation: "inArea", point: "creature.tokenCenter", area: "area", negate },
  };
}

export function logic(def: Definition) {
  return "Creature’s token center is " + (def.test.negate ? "outside" : "inside") + " Area.";
}

export function conditionConnection(s: Card, out: Row, t: Card, input: Row, cards: Card[] = []) {
  if (s.conditionId && s.rows.length === 2)
    return t.filterBy === "condition" && input.name === "condition" && out.type === input.type;
  if (isPiece(t)) return goesAs(cards, out.type, input.type) || input.type === "Any";
  if (t.each) return itemType(cards, out) !== undefined;
  if (t.filterBy === "condition" && input.name === "condition") return false;
  if (t.filterBy === "item" && input.type === "Any") return !out.type.endsWith("[]") && out.type !== "Signal";
  if (t.conditionId || t.filterBy) return goesAs(cards, out.type, input.type);
  return true;
}

// Pure authoring semantics. The caller supplies the current token center.
export function evaluateCondition(def: Definition, center: Point, area: AreaAt): boolean {
  return inArea(area, center) !== def.test.negate;
}

export function evaluateFilter<T>(item: T, condition: boolean) {
  return condition ? { action: "forward" as const, item } : { action: "next" as const };
}
