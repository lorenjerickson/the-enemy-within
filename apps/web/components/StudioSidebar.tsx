import { useId, type ReactNode } from "react";

const tabs = [
  { label: "Rules", path: "M4 3h6v6H4z M14 15h6v6h-6z M7 9v7q0 2 2 2h5 M10 6h5q2 0 2 2v7" },
  { label: "Conditions", path: "M12 3l9 9-9 9-9-9z M8.5 12l2.5 2.5 4.5-5" },
  { label: "Filters", path: "M3 4h18l-7 8.5V20l-4-2v-5.5z" },
  { label: "Diagram contents", path: "M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11" },
  { label: "System tools", path: "M3 7h3m6 0h9M3 17h9m6 0h3 M12 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M18 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0" },
];

export function nextSidebarTab(current: number, key: string) {
  switch (key) {
    case "ArrowDown": return (current + 1) % tabs.length;
    case "ArrowUp": return (current + tabs.length - 1) % tabs.length;
    case "Home": return 0;
    case "End": return tabs.length - 1;
    default: return undefined;
  }
}

export function StudioSidebar({ children, active, setActive, first = "Rules" }: {
  /** What the first tab holds: the rules, or the domain model. */
  first?: string;
  children: [ReactNode, ReactNode, ReactNode, ReactNode, ReactNode];
  active: number;
  setActive: (tab: number) => void;
}) {
  const prefix = useId();
  const named = tabs.map((t, i) => (i ? t : { ...t, label: first }));
  return (
    <aside className="sg-sidebar" aria-label="System design">
      <div className="sg-tabs" role="tablist" aria-label="Sidebar" aria-orientation="vertical">
        {named.map(({ label, path }, i) => (
          <button key={i} type="button" role="tab" id={prefix + "-tab-" + i}
            aria-controls={prefix + "-panel-" + i} aria-selected={active === i}
            aria-label={label} title={label} tabIndex={active === i ? 0 : -1}
            onClick={(event) => { event.currentTarget.focus(); setActive(i); }}
            onKeyDown={(event) => {
              const next = nextSidebarTab(i, event.key);
              if (next === undefined) return;
              event.preventDefault();
              setActive(next);
              document.getElementById(prefix + "-tab-" + next)?.focus();
            }}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d={path} />
            </svg>
          </button>
        ))}
      </div>
      {/* Keep forms mounted so a look at the diagram list preserves unfinished definitions. */}
      {named.map(({ label }, i) => (
        <div role="tabpanel" key={i} id={prefix + "-panel-" + i}
          aria-labelledby={prefix + "-tab-" + i} hidden={active !== i}>
          <h2>{label}</h2>
          {children[i]}
        </div>
      ))}
    </aside>
  );
}
