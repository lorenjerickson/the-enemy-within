import { useState } from "react";
import type { ConditionView, FilterView, FormulaView } from "@wanderlust/contracts";
import { PLURAL, type Kind } from "../lib/condition-graph";

export const pieceMime = { condition: "application/x-wanderlust-condition", filter: "application/x-wanderlust-filter", formula: "application/x-wanderlust-formula" };
const intro = { condition: "A yes or no question.", filter: "Takes a list and gives back what matches.", formula: "What something comes to, worked out from its inputs. It never rolls or changes anything." };

/** The system's conditions, filters or formulae: found by name, input or what uses them. */
export function PieceList<P extends ConditionView | FilterView | FormulaView>({ kind, pieces, open, place }: {
  kind: Kind; pieces: P[]; open: (id: string) => void; place: (c: P) => void;
}) {
  const [query, search] = useState("");
  const q = query.trim().toLowerCase();
  const found = pieces.filter((c) => [c.name, ...c.inputs.map((i) => i.name), ...c.usedBy].some((s) => s.toLowerCase().includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <section className="sg-library">
      <input aria-label={"Search " + PLURAL[kind]} placeholder={"Search " + PLURAL[kind] + "…"} value={query} onChange={(e) => search(e.target.value)} />
      <button onClick={() => open("")}>＋ New {kind}</button>
      <p>{intro[kind]} Drag one onto the canvas, or press ＋ to place it.</p>
      {found.map((c) => {
        const failing = (c.examples as { result: { passes: boolean } }[]).filter((e) => !e.result.passes).length;
        return (
          <div key={c.id} className="sg-definition">
            <button draggable onDragStart={(e) => {
              e.dataTransfer.setData(pieceMime[kind], c.id);
              e.dataTransfer.effectAllowed = "copy";
            }} onClick={() => open(c.id)}>
              {c.name}
              <span className="sg-muted">{c.inputs.map((i) => i.name).join(", ") || "no inputs"}</span>
              <span className="sg-muted">{c.usedBy.length ? "Used by " + c.usedBy.join("; ") : "platform" in c && c.platform ? "Used by the platform" : "Not used yet"}</span>
              {failing > 0 && <span className="sg-failing">{failing} example{failing > 1 ? "s" : ""} not passing</span>}
            </button>
            <button aria-label={"Place " + c.name + " on the canvas"} onClick={() => place(c)}>＋</button>
          </div>
        );
      })}
      {!found.length && <p>{q ? "No matches." : "No " + PLURAL[kind] + " yet."}</p>}
    </section>
  );
}
