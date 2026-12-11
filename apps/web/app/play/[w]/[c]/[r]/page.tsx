import Link from "next/link";
import { notFound } from "next/navigation";
import { api, must } from "../../../../../lib/api";
import { liveUrl } from "../../../../../lib/scope";
import { RunPage } from "../../../../../components/RunPage";

/** A run's page (G4), for its GM or an admitted spectator: the view the server folded for them, then live updates. */
export default async function Run({ params }: { params: Promise<{ w: string; c: string; r: string }> }) {
  const { w, c, r } = await params;
  const got = await (await api()).world(w).campaign(c).run(r).view();
  if (!got.ok && (got.error.error === "not-found" || got.error.error === "forbidden")) notFound();
  const view = await must(got);
  return (
    <main className="wide">
      <p className="crumbs">
        <Link href="/">Home</Link>
        {view.viewer === "gm" && <> · <Link href={`/worlds/${w}/campaigns/${c}/runs`}>Runs</Link></>}
      </p>
      <RunPage initial={view} liveUrl={liveUrl()} />
    </main>
  );
}
