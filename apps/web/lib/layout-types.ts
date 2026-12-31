import type { Wire } from "./diagram-types";
export type Point = { x: number; y: number };
export type Box = Point & { id: string; width: number; height: number };
export type Link = Pick<Wire, "id" | "source" | "target"> & { from: Point; to: Point };
