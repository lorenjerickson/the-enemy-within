import type { Dimensions, NodeChange } from "@xyflow/react";

// React Flow clears handle bounds and hides a controlled node if its next
// render omits measured. Keep sizes out of the diagram and its undo history.
export function updateMeasurements(previous: Map<string, Dimensions>, changes: NodeChange[]) {
  let next = previous;
  for (const change of changes) {
    if (change.type !== "dimensions" || !change.dimensions) continue;
    const size = next.get(change.id);
    if (size?.width === change.dimensions.width && size.height === change.dimensions.height) continue;
    if (next === previous) next = new Map(previous);
    next.set(change.id, change.dimensions);
  }
  return next;
}
