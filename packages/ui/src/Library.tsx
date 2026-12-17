import type { ReactNode } from "react";
import { cx } from "./cx.ts";
import { Icon, type IconName } from "./Icon.tsx";
import type { LinkComponent } from "./link.ts";
import { SectionLabel } from "./Lists.tsx";

// A library's parts (U3, Q5): one toolbar, one card in one grid for every kind of thing, one empty state. A thing
// with an image shows its artwork; one without shows its name and description on the same card.

export type Filter = { label: string; href: string; active?: boolean };

/** The toolbar over a library: a search box (a GET form on `q`), filter chips that are links. */
export function LibraryToolbar({ search, filters, link: Link = "a", children }: {
  search?: { placeholder: string; value?: string; action?: string; hidden?: Record<string, string> };
  filters?: Filter[];
  link?: LinkComponent;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {search && (
        <form role="search" action={search.action} className="relative w-full md:w-[267px]">
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-fg-muted" />
          <input
            type="search"
            name="q"
            defaultValue={search.value}
            placeholder={search.placeholder}
            aria-label={search.placeholder}
            className="h-8 w-full rounded-[6px] border border-line-subtle bg-surface-2 pr-2.5 pl-8 text-body text-fg placeholder:text-fg-muted focus:border-amber focus:outline-none"
          />
          {Object.entries(search.hidden ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        </form>
      )}
      {filters?.map((f) => (
        <Link
          key={f.href}
          href={f.href}
          aria-current={f.active ? "true" : undefined}
          className={cx(
            "inline-flex h-7 items-center rounded-full border px-3 text-label no-underline",
            f.active ? "border-amber bg-amber-tint text-amber" : "border-line text-fg-secondary hover:text-fg",
          )}
        >
          {f.label}
        </Link>
      ))}
      {children && <span className="ml-auto flex items-center gap-2">{children}</span>}
    </div>
  );
}

/** The grid every library uses (Figma Items: 5 columns at 1440 px, 2 on a phone). */
export function CardGrid({ children, label, className }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <ul aria-label={label} className={cx("m-0 grid list-none grid-cols-2 gap-4 p-0 md:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]", className)}>
      {children}
    </ul>
  );
}

export type CardProps = {
  title: ReactNode;
  /** Where the card opens; without it the card is not a link (media: it plays in place). */
  href?: string;
  /** Under the title: a type, a slot (Figma: Small, text/secondary). */
  meta?: ReactNode;
  /** The card's text: two lines at most. */
  description?: ReactNode;
  /** The artwork's link, for a thing that has an image; `placeholder` for one that could and has none. */
  image?: string | null;
  placeholder?: ReactNode;
  glyph?: IconName;
  chips?: ReactNode;
  /** Buttons under the card, outside its link (Rename, Remove). */
  actions?: ReactNode;
  /** Artwork to show as it is, in place of `image` (a video or audio that plays). */
  art?: ReactNode;
  link?: LinkComponent;
};

/**
 * A library card: in a CardGrid. With `image` (or `placeholder`) the artwork sits on a square over the name; without,
 * the card is the name and description on surface/1.
 */
export function Card({ title, href, meta, description, image, placeholder, glyph, chips, actions, art: own, link = "a" }: CardProps) {
  const art = image !== undefined || placeholder !== undefined || own !== undefined;
  const Body = (href ? link : "div") as LinkComponent;
  return (
    <li className="flex min-w-0 flex-col gap-2">
      <Body
        href={href as string}
        className={cx(
          "group flex h-full flex-col gap-1 text-fg no-underline",
          !art && "rounded-[8px] border border-line-subtle bg-surface-1 p-3 hover:border-line hover:bg-surface-2",
        )}
      >
        {art && (
          <span className="mb-2 grid aspect-square place-items-center overflow-hidden rounded-[8px] bg-surface-2 text-small text-fg-muted group-hover:ring-1 group-hover:ring-line">
            {own ?? (image ? <img src={image} alt="" className="size-full object-cover" /> : placeholder)}
          </span>
        )}
        <span className="flex min-w-0 items-center gap-2">
          {glyph && !art && <Icon name={glyph} className="text-fg-secondary" />}
          <span className="truncate text-body-strong text-fg">{title}</span>
        </span>
        {meta && <span className="truncate text-small text-fg-secondary">{meta}</span>}
        {description && <span className="line-clamp-2 text-small text-fg-secondary">{description}</span>}
        {chips && <span className="mt-1 flex flex-wrap gap-1.5">{chips}</span>}
      </Body>
      {actions && <span className="flex flex-wrap gap-1.5">{actions}</span>}
    </li>
  );
}

/** A library with nothing in it yet: what it holds and how to add the first (Figma Bestiary: "No creatures yet"). */
export function EmptyState({ title, children, action, glyph = "plus" }: { title: ReactNode; children?: ReactNode; action?: ReactNode; glyph?: IconName }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[8px] border border-dashed border-line px-6 py-12 text-center">
      <span className="grid size-10 place-items-center rounded-full bg-surface-2 text-fg-secondary"><Icon name={glyph} className="size-5" /></span>
      <span className="text-heading text-fg">{title}</span>
      {children && <span className="max-w-[28rem] text-body text-fg-secondary">{children}</span>}
      {action && <span className="mt-2">{action}</span>}
    </div>
  );
}

/**
 * A group of an editor's fields (Figma Edit creature: "HEALTH", "MOVEMENT"): a section label with its divider over
 * the fields, never a box (regions are separated by tone and dividers, not cards in cards). Untitled, just the gap.
 */
export function Section({ title, description, action, children, className }: { title?: ReactNode; description?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("flex flex-col gap-3", className)}>
      {title && <SectionLabel action={action}>{title}</SectionLabel>}
      {description && <p className="m-0 -mt-1 text-small text-fg-muted">{description}</p>}
      {children}
    </section>
  );
}
