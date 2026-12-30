import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonClasses } from "@wanderlust/ui";
import { UpdatePanel } from "../../../../../../../components/F1Controls";
import { WorldNow } from "../../../../../../../components/WorldNow";
import { api, must } from "../../../../../../../lib/api";
import { place } from "../../../../../../../lib/scope";
import { worldThings } from "../../../../../../../lib/things";

/** A campaign's home: its own copy of the world, which it can change without changing the world (Loren, 2026-12-30). One on Turn of the Century opens on its items. */
export default async function Campaign({ params }: { params: Promise<{ w: string; c: string }> }) {
  const { w, c } = await params, p = await place(w, c);
  if (!p.ownSystem) redirect(`${p.base}/items`);
  const world = (await api()).world(w), [cards, started, { lists, own }] = await Promise.all([world.campaigns().then(must), world.campaign(c).start().then(must), worldThings(p.scope)]);
  const { pinnedVersion: has, latestVersion: latest } = cards.find((x) => x.id === c)!, box = "flex flex-wrap items-start justify-between gap-4 rounded-[8px] border border-line bg-surface-1 px-5 py-4";
  return (
    <section className="flex flex-col gap-4">
      <div className={box}>
        <p className="m-0 max-w-[60ch] text-small text-fg-secondary">
          {has ? <>This campaign has its own copy of {p.worldName}, from version {has}. What you change here doesn’t change the world or its other campaigns.</>
            : latest ? <>This campaign has no copy of {p.worldName} yet. Update it to version {latest} to get one.</>
            : <>This campaign has no copy of {p.worldName} yet, because the world hasn’t been published. Publish it, then update this campaign.</>}
        </p>
        {latest === null ? <Link href={`/worlds/${w}/versions`} className={buttonClasses("primary")}>Go to {p.worldName}’s versions</Link> : <UpdatePanel level={{ worldId: w, campaignId: c }} pinned={has} latest={latest} />}
      </div>
      {has !== null && <WorldNow base={p.base} started={started} own={own} />}
      {has !== null && !!lists.length && (
        <ul aria-label="What’s in this campaign’s copy of the world" className="m-0 grid list-none gap-3 p-0 md:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] xl:grid-cols-5">
          {lists.map((l) => (
            <li key={l.key}>
              <Link href={`${p.base}/holds/${l.key}`} className="flex h-full flex-col gap-1.5 rounded-[8px] border border-line bg-surface-1 px-4 py-3.5 text-fg no-underline hover:bg-surface-2">
                <span className="text-label text-fg-secondary">{l.label}</span>
                <span className="text-numeric text-fg">{l.things.length}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
