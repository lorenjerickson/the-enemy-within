import type { Card, Row } from "./diagram-types";

// Version 1 stores the target ID in ref and collection cardinality in type.
// Reconnecting or renaming a target must preserve the source row's cardinality.
export function isMany(row: Row) {
  return row.type.endsWith("[]");
}

export function setRelationshipTarget(row: Row, target: Card, many = isMany(row)) {
  row.ref = target.id;
  row.type = target.name + (many ? "[]" : "");
}

export function relationshipLabel(row: Row) {
  return row.name + (isMany(row) ? " · 1:N" : " · 1:1");
}
