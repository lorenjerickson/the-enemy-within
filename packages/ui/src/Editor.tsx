"use client";
import { useState, type ReactNode } from "react";
import { cx } from "./cx.ts";
import { Chip } from "./Chip.tsx";

// A tabbed editor (U3, Q6): the same data as one form, its groups as tabs, one Save for the whole of it. A tab whose
// fields changed since the editor opened shows a dot. Every tab stays in the form (hidden, not removed), so Save
// sends all of it. Save and the other actions sit at the top right, on the tabs' row, with an Unsaved chip while
// anything has changed (Figma: Save and Cancel top right); they stay inside the form, so its fields go with Save.
// With one tab there is no tab row: the actions bar alone.

export type EditorTab = { key: string; label: string; content: ReactNode };

export function TabbedEditor({ tabs, label, initial, changed, actions, footer }: {
  tabs: EditorTab[];
  label: string;
  initial?: string;
  /** Tabs with unsaved changes, by key. Without it the editor works it out from input events in each tab. */
  changed?: string[];
  /** Save, Revert and the like: at the top right, on the tabs' row. */
  actions?: ReactNode;
  /** The same as actions (U3a's name). */
  footer?: ReactNode;
}) {
  const [current, setCurrent] = useState(initial ?? tabs[0]?.key);
  const [touched, setTouched] = useState<string[]>([]);
  const dirty = changed ?? touched;
  const touch = (key: string) => !touched.includes(key) && setTouched([...touched, key]);
  return (
    <div className="flex flex-col gap-5">
      <div className="sticky top-0 z-10 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-line-subtle bg-canvas pt-1">
      <div role="tablist" aria-label={label} className="flex gap-[22px]" hidden={tabs.length < 2}>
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
      {(actions ?? footer) && (
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2 pb-2">
          {dirty.length > 0 && <Chip tone="amber">Unsaved</Chip>}
          {actions ?? footer}
        </div>
      )}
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
    </div>
  );
}
