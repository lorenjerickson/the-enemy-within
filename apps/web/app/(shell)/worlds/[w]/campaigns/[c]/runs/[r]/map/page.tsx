import Link from "next/link";
import { RunLevelMap } from "../../../../../../../../../components/MapParts";
import { api } from "../../../../../../../../../lib/api";
import { draftsAt, place } from "../../../../../../../../../lib/scope";

/** A run's map for its GM (F4e): each level with tokens, its walls and doors, and the tokens where they start. Read only. */
export default async function RunMap({ params }: { params: Promise<{ w: string; c: string; r: string }> }) {
  const { w, c, r } = await params;
  const p = await place(w, c, r);
  const drafts = await draftsAt(p.scope);
  const got = await (await api()).world(w).campaign(c).run(r).tokens();
  const tokens = got.ok ? got.value : [];
  const levelIds = [...new Set(tokens.map((t) => t.level))];
  const levels = await Promise.all(levelIds.map(async (id) => {
    const [level, pieces] = await Promise.all([drafts.levels.get(id), drafts.structures.list(id)]);
    return level.ok ? { level: level.value, pieces: pieces.ok ? pieces.value : [] } : null;
  }));
  return (
    <section>
      <p className="crumbs"><Link href={`/worlds/${w}/campaigns/${c}/runs`}>Runs</Link> › {p.campaignName}</p>
      <h2>The run&apos;s map</h2>
      {!got.ok && <p className="error">{got.error.message}</p>}
      {got.ok && !tokens.length && <p className="muted">No tokens yet. Place creatures and characters, or the party&apos;s start, on a level in the campaign&apos;s Maps, publish a version and update the run to it.</p>}
      <p className="muted">Where every token starts. Only you see this; moving tokens comes with play.</p>
      {levels.map((l) => l && (
        <article key={l.level.id} className="run-level">
          <h3>{l.level.fields.name} <span className="muted">({tokens.filter((t) => t.level === l.level.id).length} tokens)</span></h3>
          <RunLevelMap level={{ name: l.level.fields.name, mapUrl: l.level.mapUrl, pixelsPerFoot: l.level.fields.pixelsPerFoot, background: l.level.fields.background }}
            pieces={l.pieces} tokens={tokens.filter((t) => t.level === l.level.id)} />
        </article>
      ))}
    </section>
  );
}
