import { useEffect, useRef, useState } from "react";
import { everyFacet, FACETS, type Facet, toggled } from "../lib/facets";

/** In the header, beside the search: which parts of the entities show. A row of toggles, behind one button where there's no room for them. */
export function FacetFilter({ offered, hidden, change }: { offered: Facet[]; hidden: Facet[]; change: (hidden: Facet[]) => void }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  const showing = offered.filter((f) => !hidden.includes(f));
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, [open]);
  if (!offered.length) return null;
  return (
    <div ref={box} className={"sg-facets" + (hidden.length ? " hiding" : "") + (open ? " open" : "")} role="group" aria-label="What entities show"
      onKeyDown={(e) => { if (e.key === "Escape" && open) { setOpen(false); e.stopPropagation(); } }}>
      <button type="button" className="sg-facets-open" aria-expanded={open} onClick={() => setOpen(!open)}>{hidden.length ? `Showing ${showing.length} of ${offered.length}` : "Showing all"} ▾</button>
      <div className="sg-facets-list">
        <button type="button" aria-pressed={!hidden.length} onClick={() => change([])}>All</button>
        <button type="button" aria-pressed={!showing.length} title="Only names, and what each is a kind of" onClick={() => change([...everyFacet])}>None</button>
        {offered.map((f) => <button key={f} type="button" className="sg-facet" aria-pressed={!hidden.includes(f)} title={(hidden.includes(f) ? "Show " : "Hide ") + FACETS[f]}
          onClick={() => change(toggled(hidden, f, offered))}>{FACETS[f]}</button>)}
      </div>
    </div>
  );
}
