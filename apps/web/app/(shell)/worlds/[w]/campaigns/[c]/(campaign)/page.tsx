import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonClasses } from "@wanderlust/ui";
import { UpdatePanel } from "../../../../../../../components/F1Controls";
import { ListTiles, WorldNow } from "../../../../../../../components/WorldNow";
import { api, must } from "../../../../../../../lib/api";
import { place } from "../../../../../../../lib/scope";
import { worldThings } from "../../../../../../../lib/things";
import { shown } from "../../../../../../../lib/held";

const ofCampaign = (l: { key: string }) => l.key.startsWith("campaign:");
/** A campaign's home: what its system's Campaign has, then its own copy of the world, which it can change without changing the world (Loren, 2026-12-30). One on Turn of the Century opens on its items. */
export default async function Campaign({ params }: { params: Promise<{ w: string; c: string }> }) {
  const { w, c } = await params, p = await place(w, c);
  if (!p.ownSystem) redirect(`${p.base}/items`);
  const world = (await api()).world(w), [cards, started, { lists, own, campaign }] = await Promise.all([world.campaigns().then(must), world.campaign(c).start().then(must), worldThings(p.scope)]);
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
      <WorldNow base={p.base} now={started.campaign} own={campaign} edit="own" />
      <ListTiles base={p.base} label="What’s in this campaign" lists={shown(lists).filter(ofCampaign)} />
      {has !== null && <WorldNow base={p.base} now={started.world} problem={started.problem} own={own} />}
      {has !== null && <ListTiles base={p.base} label="What’s in this campaign’s copy of the world" lists={shown(lists).filter((l) => !ofCampaign(l))} />}
    </section>
  );
}
