import type { ReactNode } from "react";
import { cx } from "./cx.ts";
import { Icon } from "./Icon.tsx";

/**
 * The right-drawer guide (W1; Figma: Guide step, Drawer tab, the journey pages' right drawer): a guide's title, how
 * many of its steps are done, the steps (done, current, to do or skipped) and what to do next. The app decides the
 * steps from its data and how hiding is remembered; `hide` is its control, `GuideTab` the drawer once hidden.
 */
export type GuideStepStatus = "done" | "current" | "todo" | "skipped";
export type GuideStepView = { key: string; label: string; status: GuideStepStatus };

const STATUS_WORDS: Record<GuideStepStatus, string> = { done: "Done", current: "Current step", todo: "To do", skipped: "Skipped" };

/** One step: a marker (filled amber when done, its number otherwise), its label; the current step amber-lined. */
export function GuideStep({ n, label, status }: { n: number; label: string; status: GuideStepStatus }) {
  const current = status === "current";
  return (
    <li
      aria-current={current ? "step" : undefined}
      data-status={status}
      className={cx("flex items-center gap-3 rounded-[4px] border-l-2 py-2 pr-2", current ? "border-amber bg-surface-2 pl-2.5 text-fg" : "border-transparent pl-2.5 text-fg-secondary")}
    >
      <span
        aria-hidden="true"
        className={cx(
          "inline-flex size-5 shrink-0 items-center justify-center rounded-full text-label",
          status === "done" ? "bg-amber text-on-amber" : current ? "bg-amber-tint text-amber" : "bg-surface-3 text-fg-secondary",
        )}
      >
        {status === "done" ? <Icon name="check" /> : n}
      </span>
      <span className={cx("min-w-0 flex-1 text-body", status === "skipped" && "line-through decoration-fg-muted")}>{label}</span>
      <span className="sr-only">({STATUS_WORDS[status]})</span>
    </li>
  );
}

export type GuideDrawerProps = {
  title: string;
  /** Which guide this is part of, and where, e.g. Part of "From nothing to your first session" · step 2 of 6. */
  part?: ReactNode;
  steps: GuideStepView[];
  /** What to do next: one primary button or link. */
  action?: ReactNode;
  /** The control that hides the guide. */
  hide?: ReactNode;
  className?: string;
};

export function GuideDrawer({ title, part, steps, action, hide, className }: GuideDrawerProps) {
  const done = steps.filter((s) => s.status === "done").length;
  return (
    <aside aria-label="Guide" className={cx("flex w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-line-subtle bg-surface-1 px-4 py-5", className)}>
      <header className="flex items-start gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="m-0 text-heading text-fg">{title}</h2>
          <p className="m-0 text-small text-fg-muted">{done} of {steps.length} done</p>
        </div>
      </header>
      {part && <p className="m-0 text-label uppercase tracking-wide text-fg-muted">{part}</p>}
      <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
        {steps.map((s, i) => <GuideStep key={s.key} n={i + 1} label={s.label} status={s.status} />)}
      </ol>
      {(action || hide) && <div className="flex items-center gap-3">{action}{hide}</div>}
    </aside>
  );
}

/** The drawer when hidden: a narrow tab at the right edge that shows the guide again (`children` is its button). */
export function GuideTab({ children, className }: { children: ReactNode; className?: string }) {
  return <aside aria-label="Guide (hidden)" className={cx("flex shrink-0 flex-col items-center border-l border-line-subtle bg-surface-1 px-1.5 py-3", className)}>{children}</aside>;
}
