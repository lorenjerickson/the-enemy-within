import Link from "next/link";
import type { HeldList, WorldStarted, WorldsOwn } from "@wanderlust/contracts";
import { buttonClasses } from "@wanderlust/ui";

/** The world as it is once its own rules have heard it's ready, or the campaign, and the way into what it has itself. `base`: the world's pages, or a campaign's; `edit`: where its own fields are. */
export function WorldNow({ base, now, problem = null, own, edit = "fields", apart }: { base: string; now: WorldStarted["world"]; problem?: string | null; own: WorldsOwn["own"]; edit?: "fields" | "own"; /** The field for the world’s location, which has its own place on the left. */ apart?: string }) {
  if (!now || !(now.values.length > 0 || problem)) return null;
  // One thing the world itself has is a way into it.
  const to = (label: string) => { const b = own?.of.blanks.find((x) => x.label === label && x.type === "pick" && !x.many && !x.keys), id = b && own!.thing.values[b.key]; return typeof id === "string" ? `${base}/things/${id}` : undefined; };
  return (
    <section aria-label={now.what} className="flex flex-col gap-2 rounded-[8px] border border-line bg-surface-1 px-5 py-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="m-0 text-body-strong text-fg">{now.what}</h2>
        {own?.of.blanks.some((b) => b.type && b.key !== apart) && <Link href={`${base}/${edit}`} className={buttonClasses()}>Edit</Link>}
      </div>
      {problem && <p role="alert" className="m-0 text-small text-fg">It couldn’t get ready: {problem}</p>}
      <dl className="m-0 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-small">
        {now.values.map((v) => <div key={v.name} className="contents"><dt className="text-fg-secondary">{v.name}</dt><dd className="m-0 text-fg">{to(v.name) ? <Link href={to(v.name)!}>{v.words}</Link> : v.words}</dd></div>)}
      </dl>
    </section>
  );
}

/** The way into each list, with how much is in it. */
export function ListTiles({ base, label, lists }: { base: string; label: string; lists: HeldList[] }) {
  if (!lists.length) return null;
  return (
    <ul aria-label={label} className="m-0 grid list-none gap-3 p-0 md:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] xl:grid-cols-5">
      {lists.map((l) => (
        <li key={l.key}>
          <Link href={`${base}/holds/${l.key}`} className="flex h-full flex-col gap-1.5 rounded-[8px] border border-line bg-surface-1 px-4 py-3.5 text-fg no-underline hover:bg-surface-2">
            <span className="text-label text-fg-secondary">{l.label}</span>
            <span className="text-numeric text-fg">{l.things.length}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
