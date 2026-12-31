import type { Diagram } from "@wanderlust/contracts";
export type Card = Diagram["cards"][number];
export type Row = Card["rows"][number];
export type Wire = Diagram["wires"][number];
