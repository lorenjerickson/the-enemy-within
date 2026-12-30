import Link from "next/link";
import type { WorldStarted, WorldsOwn } from "@wanderlust/contracts";
import { buttonClasses } from "@wanderlust/ui";

/** The world as it is once its own rules have heard it's ready, and the way into what it has itself. `base`: the world's pages, or a campaign's of its copy. */
export function WorldNow({ base, started, own }: { base: string; started: WorldStarted; own: WorldsOwn["own"] }) {
  if (!started.world || !(started.world.values.length > 0 || started.problem)) return null;
  // One thing the world itself has is a way into it.
  const to = (label: string) => { const b = own?.of.blanks.find((x) => x.label === label && x.type === "pick" && !x.many && !x.keys), id = b && own!.thing.values[b.key]; return typeof id === "string" ? `${base}/things/${id}` : undefined; };
  return (
    <section aria-label={started.world.what} className="flex flex-col gap-2 rounded-[8px] border border-line bg-surface-1 px-5 py-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="m-0 text-body-strong text-fg">{started.world.what}</h2>
        {own?.of.blanks.some((b) => b.type) && <Link href={`${base}/fields`} className={buttonClasses()}>Edit</Link>}
      </div>
      {started.problem && <p role="alert" className="m-0 text-small text-fg">It couldn’t get ready: {started.problem}</p>}
      <dl className="m-0 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-small">
        {started.world.values.map((v) => <div key={v.name} className="contents"><dt className="text-fg-secondary">{v.name}</dt><dd className="m-0 text-fg">{to(v.name) ? <Link href={to(v.name)!}>{v.words}</Link> : v.words}</dd></div>)}
      </dl>
    </section>
  );
}
