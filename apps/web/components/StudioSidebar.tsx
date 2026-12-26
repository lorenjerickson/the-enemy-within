import { useId, type ReactNode } from "react";

type Tab = { label: string; path: string };
export const outlineTab: Tab = { label: "Diagram outline", path: "M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11" };
const studioTabs: Tab[] = [
  { label: "Domain", path: "M12 3l8 4.5v9L12 21l-8-4.5v-9z M4 7.5l8 4.5 8-4.5 M12 12v9" },
  { label: "Rules", path: "M4 3h6v6H4z M14 15h6v6h-6z M7 9v7q0 2 2 2h5 M10 6h5q2 0 2 2v7" },
  { label: "Conditions", path: "M12 3l9 9-9 9-9-9z M8.5 12l2.5 2.5 4.5-5" },
  { label: "Filters", path: "M3 4h18l-7 8.5V20l-4-2v-5.5z" },
  { label: "Formulae", path: "M17 4H7l6 8-6 8h10" },
  outlineTab,
  { label: "Tools", path: "M3 7h3m6 0h9M3 17h9m6 0h3 M12 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M18 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0" },
];

export function nextSidebarTab(current: number, key: string, count = studioTabs.length) {
  switch (key) {
    case "ArrowDown": return (current + 1) % count;
    case "ArrowUp": return (current + count - 1) % count;
    case "Home": return 0;
    case "End": return count - 1;
    default: return undefined;
  }
}

/** Every way back to a list looks and reads the same, and has the same place. */
export function BackTo({ list, go }: { list: string; go: () => void }) {
  return <button className="sg-back" onClick={go}>← Back to {list}</button>;
}

export function StudioSidebar({ children, active, setActive, back, tabs = studioTabs, name = "System design" }: {
  /** One for each tab. */
  children: ReactNode[];
  /** The way back to a list, at the top of a tab: one for each that has one. */
  back?: ReactNode[];
  tabs?: Tab[];
  name?: string;
  active: number;
  setActive: (tab: number) => void;
}) {
  const prefix = useId();
  return (
    <aside className="sg-sidebar" aria-label={name}>
      <div className="sg-tabs" role="tablist" aria-label="Sidebar" aria-orientation="vertical">
        {tabs.map(({ label, path }, i) => (
          <button key={i} type="button" role="tab" id={prefix + "-tab-" + i}
            aria-controls={prefix + "-panel-" + i} aria-selected={active === i}
            aria-label={label} title={label} tabIndex={active === i ? 0 : -1}
            onClick={(event) => { event.currentTarget.focus(); setActive(i); }}
            onKeyDown={(event) => {
              const next = nextSidebarTab(i, event.key, tabs.length);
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
      {tabs.map(({ label }, i) => (
        <div role="tabpanel" key={i} id={prefix + "-panel-" + i}
          aria-labelledby={prefix + "-tab-" + i} hidden={active !== i}>
          {back?.[i]}
          <h2>{label}</h2>
          {children[i]}
        </div>
      ))}
    </aside>
  );
}
