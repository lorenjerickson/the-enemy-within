export type Spot = { x: number; y: number };
/** A spot on a level this far across and down, to a tenth. */
export const within = (p: Spot, across: number, down: number): Spot => { const to = (n: number, most: number) => Math.round(Math.min(Math.max(n, 0), most) * 10) / 10; return { x: to(p.x, across), y: to(p.y, down) }; };
