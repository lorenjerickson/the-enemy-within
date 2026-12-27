import type { RoundTo } from "@wanderlust/engine/numbers";

/** Which way a Round goes, on the block, on every canvas. */
export function RoundWay({ value = "down", change }: { value?: string; change: (to: RoundTo) => void }) {
  return <select className="nodrag nopan sg-choose" aria-label="Which way it rounds" value={value} onChange={(e) => change(e.target.value as RoundTo)}>
    <option value="down">Down</option><option value="up">Up</option><option value="nearest">Nearest</option>
  </select>;
}
