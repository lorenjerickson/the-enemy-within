"use client";
import { useState, type ReactNode } from "react";
import { cx } from "./cx.ts";

// A tabbed editor (U3, Q6): the same data as one form, its groups as tabs, one Save for the whole of it. A tab whose
// fields changed since the editor opened shows a dot. Every tab stays in the form (hidden, not removed), so Save
// sends all of it.

export type EditorTab = { key: string; label: string; content: ReactNode };

export function TabbedEditor({ tabs, label, initial, changed, footer }: {
  tabs: EditorTab[];
  label: string;
  initial?: string;
  /** Tabs with unsaved changes, by key. Without it the editor works it out from input events in each tab. */
  changed?: string[];
  footer?: ReactNode;
}) {
  const [current, setCurrent] = useState(initial ?? tabs[0]?.key);
  const [touched, setTouched] = useState<string[]>([]);
  const dirty = changed ?? touched;
  const touch = (key: string) => !touched.includes(key) && setTouched([...touched, key]);
  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label={label} className="flex gap-[22px] border-b border-line-subtle">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`tab-${t.key}`}
            aria-selected={t.key === current}
            aria-controls={`panel-${t.key}`}
            onClick={() => setCurrent(t.key)}
            className={cx(
              "-mb-px inline-flex cursor-pointer items-center gap-1.5 rounded-none border-0 border-b-2 bg-transparent px-0 pb-[9px] text-label",
              t.key === current ? "border-amber text-fg" : "border-transparent text-fg-secondary hover:text-fg",
            )}
          >
            {t.label}
            {dirty.includes(t.key) && <span aria-label="unsaved changes" className="size-1.5 rounded-full bg-amber" />}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div
          key={t.key}
          role="tabpanel"
          id={`panel-${t.key}`}
          aria-labelledby={`tab-${t.key}`}
          hidden={t.key !== current}
          onInput={() => touch(t.key)}
          onChange={() => touch(t.key)}
          className="flex flex-col gap-4"
        >
          {t.content}
        </div>
      ))}
      {footer && <div className="sticky bottom-0 flex items-center justify-end gap-2 border-t border-line-subtle bg-canvas py-3">{footer}</div>}
    </div>
  );
}
