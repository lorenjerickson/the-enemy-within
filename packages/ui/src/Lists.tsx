import type { ReactNode } from "react";
import { cx } from "./cx.ts";
import { Icon, type IconName } from "./Icon.tsx";
import type { LinkComponent } from "./link.ts";

export type Tab = { label: ReactNode; href: string; count?: number; active?: boolean };

/** A row of tabs that go to pages (Figma: gap 22, the active tab's label in text/primary over a 2 px amber line). */
export function Tabs({ tabs, label, link: Link = "a", className }: { tabs: Tab[]; label: string; link?: LinkComponent; className?: string }) {
  return (
    <nav aria-label={label} className={cx("flex gap-[22px] border-b border-line-subtle", className)}>
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={cx(
            "-mb-px inline-flex items-center gap-1.5 border-b-2 pb-[9px] text-label no-underline transition-colors",
            t.active ? "border-amber text-fg" : "border-transparent text-fg-secondary hover:text-fg",
          )}
        >
          {t.label}
          {t.count !== undefined && <span className="text-small text-fg-muted">{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

export type ListRowProps = {
  title: ReactNode;
  subtitle?: ReactNode;
  glyph?: IconName;
  /** A chip after the title (a draft, an unpublished change). */
  chip?: ReactNode;
  selected?: boolean;
  /** A thing that removes or blocks (a trap): its glyph is on red. */
  danger?: boolean;
  href?: string;
  link?: LinkComponent;
  className?: string;
};

/**
 * A row of a library list (Figma: glyph, title and subtitle, a chevron; the selected row on surface/2 with an amber
 * bar on its left edge). A link when given `href`.
 */
export function ListRow({ title, subtitle, glyph, chip, selected, danger, href, link: Link = "a", className }: ListRowProps) {
  const body = (
    <>
      {selected && <span aria-hidden="true" className="absolute left-0 top-1/2 h-[42px] w-0.5 -translate-y-1/2 rounded-[1px] bg-amber" />}
      {glyph && (
        <span className={cx("grid size-7 shrink-0 place-items-center rounded-[6px]", danger ? "bg-danger-tint text-danger" : selected ? "bg-teal-tint text-teal" : "bg-surface-2 text-fg-secondary")}>
          <Icon name={glyph} />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-body-strong text-fg">{title}</span>
          {chip}
        </span>
        {subtitle && <span className="truncate text-small text-fg-secondary">{subtitle}</span>}
      </span>
      {href && <Icon name="chevR" className="text-fg-muted" />}
    </>
  );
  const cls = cx(
    "relative flex items-center gap-3 border-b border-line-subtle px-3 py-2.5 text-fg no-underline",
    selected ? "bg-surface-2" : href && "hover:bg-surface-1",
    className,
  );
  return href ? <Link href={href} aria-current={selected ? "page" : undefined} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}

/** A list of label and value rows (a details grid). */
export function DetailList({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cx("m-0 flex flex-col", className)}>{children}</dl>;
}

/** One label and its value (Figma: label Regular 12/16 text/muted, 140 wide; value Regular 13/19). In a DetailList. */
export function DetailRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-3 border-b border-line-subtle py-2">
      <dt className="w-[140px] shrink-0 text-small text-fg-muted">{label}</dt>
      <dd className="m-0 min-w-0 flex-1 text-body text-fg">{children}</dd>
    </div>
  );
}

/**
 * A section's heading (Figma: Caption 10/14 uppercase, 8% tracking, text/muted, then a 1 px rule filling the row), with
 * an optional action at its end, in amber.
 */
export function SectionLabel({ children, action, as: Heading = "h2", className }: { children: ReactNode; action?: ReactNode; as?: "h2" | "h3" | "h4"; className?: string }) {
  return (
    <div className={cx("flex items-center gap-2.5", className)}>
      <Heading className="m-0 whitespace-nowrap text-caption uppercase tracking-[0.08em] text-fg-muted">{children}</Heading>
      <span aria-hidden="true" className="h-px flex-1 bg-line-subtle" />
      {action && <span className="text-label text-amber [&_a]:text-amber [&_a]:no-underline [&_button]:text-amber">{action}</span>}
    </div>
  );
}

export type TableRow = { key: string; cells: ReactNode[] };

/**
 * A table (Figma: Caption headers in text/muted; rows with 1 px rules; the first column Medium in text/primary, the
 * others Regular in text/secondary).
 */
export function Table({ head, rows, caption, className }: { head: ReactNode[]; rows: TableRow[]; caption?: string; className?: string }) {
  const cell = "px-1.5 first:pl-2.5 last:pr-2.5 border-b border-line-subtle text-left align-top";
  return (
    <table className={cx("w-full border-collapse", className)}>
      {caption && <caption className="sr-only">{caption}</caption>}
      <thead>
        <tr>
          {head.map((h, i) => (
            <th key={i} scope="col" className={cx(cell, "py-1.5 text-caption uppercase tracking-[0.08em] text-fg-muted")}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            {r.cells.map((c, i) => (
              <td key={i} className={cx(cell, "py-2", i === 0 ? "text-body-strong text-fg" : "text-body text-fg-secondary")}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
