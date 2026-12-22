import type { ReactNode } from "react";
import { cx } from "./cx.ts";
import { Icon, type IconName } from "./Icon.tsx";
import type { LinkComponent } from "./link.ts";

// The shell (U2; Figma: Setup page, "Shared shell reference"): app bar, secondary navigation, page header, status
// bar. Plain parts: the app decides what goes in them, and leaves out what a person's role doesn't allow.

export type Destination = { label: string; href: string; current?: boolean };

/** The app bar (Figma: 44 px desktop, 56 px mobile): the wordmark, the main destinations, and what goes at its end. */
export function AppBar({ destinations, link: Link = "a", start, context, end }: { destinations: Destination[]; link?: LinkComponent; start?: ReactNode; context?: ReactNode; end?: ReactNode }) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line-subtle bg-surface-1 px-2 md:h-11 md:gap-8 md:px-4">
      {start}
      <Link href="/" className="flex items-center gap-2 text-heading text-fg no-underline">
        <Icon name="sparkles" className="text-amber" />
        Wanderlust
      </Link>
      {context}
      <nav aria-label="Main" className="hidden h-full items-stretch gap-6 md:flex">
        {destinations.map((d) => (
          <Link
            key={d.href}
            href={d.href}
            aria-current={d.current ? "page" : undefined}
            className={cx("-mb-px flex items-center border-b-2 px-2 text-label no-underline", d.current ? "border-amber text-fg" : "border-transparent text-fg-secondary hover:text-fg")}
          >
            {d.label}
          </Link>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-2">{end}</div>
    </header>
  );
}

export type NavItemProps = { label: string; href: string; icon?: IconName; count?: number; current?: boolean; link?: LinkComponent;
  /** V1: a word beside the label, as Figma's "Platform" tag on a platform kind. */
  tag?: string };

/** A secondary navigation item (Figma: 32 px, the current one on surface/3 in Medium text/primary). */
export function NavItem({ label, href, icon, count, current, tag, link: Link = "a" }: NavItemProps) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cx(
        "flex h-11 items-center gap-2.5 rounded-[6px] px-2.5 text-body no-underline md:h-8",
        current ? "bg-surface-3 font-medium text-fg" : "text-fg-secondary hover:bg-surface-2 hover:text-fg",
      )}
    >
      {icon && <Icon name={icon} className={current ? "text-fg" : "text-fg-muted"} />}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && <span className="text-small text-fg-muted">{count}</span>}
      {tag && <span className="rounded-[4px] bg-surface-3 px-1.5 py-0.5 text-small text-fg-muted">{tag}</span>}
    </Link>
  );
}

/** The top of a secondary navigation: where you are (a world and its state), with a back link above it. */
export function NavHeader({ title, subtitle, back, link: Link = "a" }: { title: ReactNode; subtitle?: ReactNode; back?: { label: string; href: string }; link?: LinkComponent }) {
  return (
    <div className="flex flex-col gap-2 px-2.5 pt-1 pb-3">
      {back && (
        <Link href={back.href} className="flex items-center gap-1.5 text-small text-fg-muted no-underline hover:text-fg">
          <Icon name="back" className="size-3.5" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-col">
        <span className="truncate text-heading text-fg">{title}</span>
        {subtitle && <span className="truncate text-small text-fg-muted">{subtitle}</span>}
      </div>
    </div>
  );
}

/** The secondary navigation's column (Figma: 224 px, surface/1, a 1 px right border). Desktop only: mobile has the menu. */
export function SideNav({ label, header, children }: { label: string; header?: ReactNode; children: ReactNode }) {
  return (
    <nav aria-label={label} className="hidden w-[224px] shrink-0 flex-col gap-px overflow-y-auto border-r border-line-subtle bg-surface-1 px-2 py-2.5 md:flex">
      {header}
      {children}
    </nav>
  );
}

/** A page's header (Figma: breadcrumb, Display title with a chip, a line of description, actions on the right). */
export function PageHeader({ crumbs, title, chip, description, actions, children }: { crumbs?: ReactNode; title: ReactNode; chip?: ReactNode; description?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-col gap-4">
      <div className="flex items-end gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {crumbs && <div className="truncate text-small text-fg-muted">{crumbs}</div>}
          <div className="flex items-center gap-2.5">
            <h1 className="m-0 truncate text-display text-fg">{title}</h1>
            {chip}
          </div>
          {description && <p className="m-0 text-body text-fg-secondary">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  );
}

/** The status bar (Figma: 28 px, surface/1): the connection and the log on the left, where you are on the right. */
export function StatusBar({ start, end }: { start?: ReactNode; end?: ReactNode }) {
  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 border-t border-line-subtle bg-surface-1 px-4 text-small text-fg-secondary">
      <div className="flex min-w-0 items-center gap-4">{start}</div>
      <div className="ml-auto min-w-0 truncate text-fg-muted">{end}</div>
    </footer>
  );
}

export type Connection = { state: "connected" | "reconnecting" | "down"; ms?: number | null; average?: number | null };

/** The live connection in the status bar (Q5): a dot (green, amber, red) and its round trip in milliseconds. */
export function ConnectionStatus({ state, ms, average }: Connection) {
  const dot = { connected: "bg-success", reconnecting: "bg-amber", down: "bg-danger" }[state];
  const words = { connected: "Connected", reconnecting: "Reconnecting", down: "Not connected" }[state];
  const timing = state === "connected" && ms != null ? `${ms} ms` : null;
  const title = timing ? `${timing}${average != null ? `, average ${average} ms` : ""}` : words;
  return (
    <span className="flex items-center gap-2" title={title} aria-label={`${words}${timing ? `, ${title}` : ""}`} role="status">
      <span aria-hidden="true" className={cx("size-1.5 rounded-full", dot)} />
      <span>{words}</span>
      {timing && <span className="text-fg-muted">{timing}</span>}
    </span>
  );
}
