import type { Diagram, SystemView } from "@wanderlust/contracts";
import type { Kind } from "../lib/condition-graph";
import { heading, KINDS, piecesOf, usersOf, type Piece } from "../lib/piece-flow";

/** Under the rules: every condition, filter and formula the rules can share, found by name, input or what uses it; and a new one. */
export function PieceList({ doc, system, query, open }: { doc: Diagram; system: Pick<SystemView, "conditions" | "filters" | "formulas">; query: string; open: (kind: Kind, id: string) => void }) {
  const q = query.trim().toLowerCase();
  return <>{KINDS.map((kind) => {
    const all = piecesOf(system, kind).map((p) => ({ ...p, usedBy: usersOf(doc, kind, p) })), found = all.filter((p) => [p.name, ...p.inputs.map((i) => i.name), ...p.usedBy].some((s) => s.toLowerCase().includes(q))).sort((a, b) => a.name.localeCompare(b.name));
    return q && !found.length ? null : (
      <section key={kind} className="sg-library" aria-label={heading(kind)}>
        <small>{heading(kind)}</small>
        {!q && <button onClick={() => open(kind, "")}>＋ New {kind}</button>}
        {found.map((p) => <button key={p.id} onClick={() => open(kind, p.id)}>{p.name}<span className="sg-muted">{uses(p)}</span><Failing piece={p} /></button>)}
      </section>
    );
  })}</>;
}
const uses = (p: Piece) => (p.usedBy.length ? "Used by " + p.usedBy.join("; ") : "platform" in p && p.platform ? "Used by the platform" : "Not used yet");
function Failing({ piece }: { piece: Piece }) {
  const n = (piece.examples as { result: { passes: boolean } }[]).filter((e) => !e.result.passes).length;
  return n ? <span className="sg-failing">{n} example{n > 1 ? "s" : ""} not passing</span> : null;
}
