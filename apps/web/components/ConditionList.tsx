import { useState } from "react";
import type { ConditionView } from "@wanderlust/contracts";

export const conditionMime = "application/x-wanderlust-condition";

/** The system's conditions: found by name, input or what uses them. */
export function ConditionList({ conditions, open, place }: {
  conditions: ConditionView[]; open: (id: string) => void; place: (c: ConditionView) => void;
}) {
  const [query, search] = useState("");
  const q = query.trim().toLowerCase();
  const found = conditions.filter((c) => [c.name, ...c.inputs.map((i) => i.name), ...c.usedBy].some((s) => s.toLowerCase().includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <section className="sg-library">
      <input aria-label="Search conditions" placeholder="Search conditions…" value={query} onChange={(e) => search(e.target.value)} />
      <button onClick={() => open("")}>＋ New condition</button>
      <p>Drag one onto the canvas, or press ＋ to place it.</p>
      {found.map((c) => {
        const failing = c.examples.filter((e) => !e.result.passes).length;
        return (
          <div key={c.id} className="sg-definition">
            <button draggable onDragStart={(e) => {
              e.dataTransfer.setData(conditionMime, c.id);
              e.dataTransfer.effectAllowed = "copy";
            }} onClick={() => open(c.id)}>
              {c.name}
              <span className="sg-muted">{c.inputs.map((i) => i.name).join(", ") || "no inputs"}</span>
              <span className="sg-muted">{c.usedBy.length ? "Used by " + c.usedBy.join("; ") : c.platform ? "Used by the platform" : "Not used yet"}</span>
              {failing > 0 && <span className="sg-failing">{failing} example{failing > 1 ? "s" : ""} not passing</span>}
            </button>
            <button aria-label={"Place " + c.name + " on the canvas"} onClick={() => place(c)}>＋</button>
          </div>
        );
      })}
      {!found.length && <p>{q ? "No matches." : "No conditions yet."}</p>}
    </section>
  );
}
