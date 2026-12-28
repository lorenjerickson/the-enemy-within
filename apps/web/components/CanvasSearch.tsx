import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { SystemView } from "@wanderlust/contracts";
import type { Diagram } from "@wanderlust/contracts/diagram";
import { find, findable, type Place } from "../lib/find";

const MOST = 40;

/** In the header: finds a node on any of the system's canvases by its name, and goes to it. Cmd+K or Ctrl+K jumps here. */
export function CanvasSearch({ doc, system, go }: { doc: Diagram; system: SystemView; go: (place: Place, facet?: string) => void }) {
  const [query, search] = useState(""), [open, setOpen] = useState(false), [at, setAt] = useState(0);
  const box = useRef<HTMLInputElement>(null), list = useRef<HTMLUListElement>(null), id = useId();
  const looking = open && !!query.trim();
  const entries = useMemo(() => (looking ? findable(doc, system) : []), [looking, doc, system]);
  const found = useMemo(() => find(entries, query), [entries, query]), shown = found.slice(0, MOST);
  useEffect(() => {
    const jump = (e: globalThis.KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      e.preventDefault();
      box.current?.focus();
      box.current?.select();
    };
    window.addEventListener("keydown", jump);
    return () => window.removeEventListener("keydown", jump);
  }, []);
  useEffect(() => {
    list.current?.children[at]?.scrollIntoView({ block: "nearest" }); // gives a promise in newer browsers: not for React
  }, [at]);
  function pick(i: number) {
    const f = shown[i];
    if (!f) return;
    setOpen(false);
    search("");
    box.current?.blur();
    go(f.place, f.facet);
  }
  function press(e: KeyboardEvent) {
    if (e.key === "Escape") setOpen(false);
    else if (!looking) return;
    else if (e.key === "ArrowDown") setAt((at + 1) % Math.max(1, shown.length));
    else if (e.key === "ArrowUp") setAt((at - 1 + shown.length) % Math.max(1, shown.length));
    else if (e.key === "Enter") pick(at);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  return (
    <div className="sg-find" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <input ref={box} role="combobox" aria-label="Find a node" aria-expanded={looking} aria-controls={id} aria-autocomplete="list" aria-keyshortcuts="Meta+K Control+K"
        aria-activedescendant={looking && shown[at] ? `${id}-${at}` : undefined} autoComplete="off" placeholder="Find a node…  ⌘K" value={query}
        onFocus={() => setOpen(true)} onChange={(e) => { search(e.target.value); setAt(0); setOpen(true); }} onKeyDown={press} />
      {looking && <div className="sg-found">
        <ul ref={list} role="listbox" id={id} aria-label="Matching nodes">
          {shown.map((f, i) => (
            <li key={f.key} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseDown={(e) => e.preventDefault()} onMouseMove={() => setAt(i)} onClick={() => pick(i)}>
              {f.name}<span className="sg-muted">{f.what}</span>
            </li>
          ))}
        </ul>
        {!found.length ? <p role="status">Nothing by that name.</p> : found.length > MOST && <p>{found.length - MOST} more. Type more of the name.</p>}
      </div>}
    </div>
  );
}
