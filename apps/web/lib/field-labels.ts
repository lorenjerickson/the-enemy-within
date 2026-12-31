import { isEntityField } from "@wanderlust/contracts/diagram";
import type { Card, Row } from "./diagram-types";

// Disambiguate for display only. Paths, mutations and stored names use the original rows.
export function fieldLabel(owner: Card, field: Row) {
  const matches = owner.rows.filter((r) => isEntityField(r) && r.name === field.name);
  if (matches.length < 2) return field.name;
  return field.name + " (" + (matches.findIndex((r) => r.id === field.id) + 1) + " of " + matches.length + ")";
}
