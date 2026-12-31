import Link from "next/link";
import type { Crumb } from "../lib/locations";

/** The way to where a page is, each a link. */
export function Crumbs({ way }: { way: Crumb[] }) {
  return (
    <nav aria-label="Where it is" className="flex flex-wrap items-center gap-1.5 text-small text-fg-secondary">
      {way.map((c, i) => <span key={c.href} className="contents">{i > 0 && <span aria-hidden="true">›</span>}<Link href={c.href} className="text-fg-secondary no-underline hover:text-fg">{c.name}</Link></span>)}
    </nav>
  );
}
