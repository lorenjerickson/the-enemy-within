import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { heading } from "../lib/piece-flow";
import { PLURAL, type Kind } from "../lib/condition-graph";

/** Asked where a Condition, Filter or Formula was dropped: which one of those there are, or a new one. Escape or a press elsewhere adds nothing. */
export function PiecePicker({ kind, at, defined, pick, create, close }: {
  kind: Kind; at: { x: number; y: number }; defined: { key: string; label: string; hint: string }[];
  pick: (key: string) => void; /** None where only what there is can be used. */ create?: (name: string) => void; close: () => void;
}) {
  const [query, search] = useState(""), [chosen, choose] = useState(0);
  const q = query.trim().toLowerCase(), found = defined.filter((d) => [d.label, d.hint].some((s) => s.toLowerCase().includes(q)));
  const box = useRef<HTMLDivElement>(null), list = useRef<HTMLUListElement>(null), id = useId();
  const [place, setPlace] = useState({ left: at.x, top: at.y });
  // Whole on the screen, wherever it was dropped.
  useLayoutEffect(() => {
    const r = box.current!.getBoundingClientRect();
    setPlace({ left: Math.max(8, Math.min(at.x, window.innerWidth - r.width - 8)), top: Math.max(8, Math.min(at.y, window.innerHeight - r.height - 8)) });
  }, [at.x, at.y]);
  useEffect(() => { list.current?.children[chosen]?.scrollIntoView({ block: "nearest" }); }, [chosen]);
  const made = create ? 1 : 0, take = (i: number) => (create && !i ? create(query.trim()) : found[i - made] && pick(found[i - made]!.key));
  function press(e: KeyboardEvent) {
    const all = found.length + made || 1;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowDown") choose((chosen + 1) % all);
    else if (e.key === "ArrowUp") choose((chosen + all - 1) % all);
    else if (e.key === "Enter") take(chosen);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  return (
    <div className="sg-picking" onPointerDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div ref={box} className="sg-picker" role="dialog" aria-label={"Which " + kind} style={place} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close(); }}>
        <input autoFocus role="combobox" aria-expanded aria-controls={id} aria-activedescendant={`${id}-${chosen}`} aria-autocomplete="list" autoComplete="off" maxLength={100}
          aria-label={"Search " + PLURAL[kind]} placeholder={"Search " + PLURAL[kind] + "…"} value={query}
          onChange={(e) => { const next = e.target.value; search(next); choose(next.trim() && defined.some((d) => (d.label + "\n" + d.hint).toLowerCase().includes(next.trim().toLowerCase())) ? made : 0); }} onKeyDown={press} />
        <ul ref={list} role="listbox" id={id} aria-label={heading(kind)}>
          {[...(create ? [{ key: "", label: `＋ Create new ${kind}`, hint: query.trim() && `Called “${query.trim()}”` }] : []), ...found].map((d, i) => (
            <li key={d.key} id={`${id}-${i}`} role="option" aria-selected={i === chosen} onMouseDown={(e) => e.preventDefault()} onMouseMove={() => choose(i)} onClick={() => take(i)}>
              {d.label}{d.hint && <span className="sg-muted">{d.hint}</span>}
            </li>
          ))}
        </ul>
        {!found.length && <p>{q ? "None by that name." : `No ${PLURAL[kind]} yet.`}</p>}
      </div>
    </div>
  );
}
