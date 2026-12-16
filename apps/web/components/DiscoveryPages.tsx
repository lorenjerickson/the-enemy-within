import Link from "next/link";
import { notFound } from "next/navigation";
import { Attachable, ATTACHABLE_LABELS, PATH_LABELS, type AttachedName, type Discovery, type ThingCheck } from "@wanderlust/contracts";
import { isModifierTarget, targetLabel } from "@wanderlust/engine/modifiers";
import { must } from "../lib/api";
import { draftsAt, type Place } from "../lib/scope";
import { DiscoveryForm } from "./DiscoveryForm";

/** F5a: discoveries' pages for the GM, in a world, a campaign or a run: the list, one discovery, and a thing's own list. */

const here = (p: Place) => (p.scope.runId ? "run" : p.scope.campaignId ? "campaign" : "world");
const mark = (p: Place, d: Discovery) =>
  d.origin === here(p) ? (p.scope.campaignId ? `This ${here(p)}'s` : null) : d.origin === "world" ? "The world's" : "The campaign's";
const named = (o: { name: string; where: string | null }) => (o.where ? `${o.name} (${o.where})` : o.name);

/** The discoveries here, as cards: name, what it's attached to, and whether it's on a map. */
export async function DiscoveriesPage({ p }: { p: Place }) {
  const all = await must(await (await draftsAt(p.scope)).discoveries.list());
  return (
    <section>
      {p.scope.runId && <p className="crumbs"><Link href={`/worlds/${p.scope.worldId}/campaigns/${p.scope.campaignId}/runs`}>Runs</Link></p>}
      {p.scope.runId && <h2>{p.campaignName}: discoveries</h2>}
      <p className="actions"><Link className="button" href={`${p.base}/discoveries/new`}>Add discovery</Link></p>
      {all.length ? (
        <ul className="cards">
          {all.map((d) => (
            <li key={d.id}>
              <Link href={`${p.base}/discoveries/${d.id}`} className="card">
                <span className="card-body">
                  <strong>{d.fields.name}</strong>
                  {d.fields.text && <span className="clamp">{d.fields.text}</span>}
                  <span className="muted clamp">{d.on.length ? `On ${d.on.map(named).join(", ")}` : "Not attached to anything yet"}{d.spot ? `. On the map of ${d.spot.levelName}.` : ""}</span>
                  {mark(p, d) && <span className="mark">{mark(p, d)}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="muted">No discoveries yet. A discovery is something the players can find: a clue, a secret, a rumour. Until they find it, only you see it.</p>}
    </section>
  );
}

/** One discovery's page, or a new one's (id null); `on` ("kind:id") starts a new one attached to that thing. */
export async function DiscoveryPage({ p, id, on }: { p: Place; id: string | null; on?: string }) {
  const drafts = await draftsAt(p.scope);
  const d = id ? await drafts.discoveries.get(id) : null;
  if (id && (!d || !d.ok)) notFound();
  const discovery = d && d.ok ? d.value : null;
  let preset: AttachedName | null = null;
  if (!discovery && on) {
    const [k, thing] = on.split(":");
    const kind = Attachable.safeParse(k);
    if (kind.success) {
      const things = await drafts.discoveries.attachable(kind.data);
      const t = things.ok ? things.value.find((x) => x.id === thing) : undefined;
      if (t) preset = t;
    }
  }
  // F5c: what its grants can point at here.
  const [items, locations, objectives] = await Promise.all([drafts.items().then(must), drafts.locations.list().then(must), drafts.objectives.list().then(must)]);
  const choices = {
    items: items.map((x) => ({ id: x.id, name: x.fields.name })),
    places: locations.flatMap((l) => [{ kind: "location" as const, id: l.id, name: l.fields.name }, ...l.levels.map((v) => ({ kind: "level" as const, id: v.id, name: `${v.name} (${l.fields.name})` }))]),
    objectives: objectives.map((o) => ({ id: o.id, name: o.fields.name })),
  };
  const inherited = discovery && discovery.origin !== here(p)
    ? `This is the ${discovery.origin}'s discovery, so it can't be changed here. To add to it, make a discovery of this ${here(p)}'s and attach it to this one.`
    : null;
  return (
    <section>
      <p className="crumbs"><Link href={`${p.base}/discoveries`}>{p.campaignName ? `${p.campaignName}: discoveries` : "Discoveries"}</Link></p>
      <h2>{discovery ? discovery.fields.name : "New discovery"}</h2>
      {discovery && (
        <p className="muted">
          {discovery.spot ? <>On the map of <Link href={`${p.base.replace(/\/runs\/[^/]+$/, "")}/maps/levels/${discovery.spot.level}`}>{discovery.spot.levelName}</Link>.</>
            : discovery.origin === "run" ? "A run's own discoveries can't be put on a map yet."
            : "Not on a map. To put it on one, open a level's map and use Discovery spots."}
        </p>
      )}
      <DiscoveryForm key={discovery?.id ?? "new"} scope={p.scope} base={p.base} initial={discovery} preset={preset} inherited={inherited} choices={choices} />
    </section>
  );
}

/** A thing's discoveries (an item's, a creature's, a character's, a level's), with "New discovery here". */
export async function DiscoveriesHere({ p, kind, id }: { p: Place; kind: Attachable; id: string }) {
  const drafts = await draftsAt(p.scope);
  const r = await drafts.discoveries.list(id);
  if (!r.ok) return null;
  const checks = await drafts.discoveries.checks(id);
  return (
    <section className="discoveries-here" aria-label="Discoveries">
      <h3>Discoveries</h3>
      {r.value.length ? (
        <ul>
          {r.value.map((d) => <li key={d.id}><Link href={`${p.base}/discoveries/${d.id}`}>{d.fields.name}</Link>{mark(p, d) && <span className="mark"> {mark(p, d)}</span>}</li>)}
        </ul>
      ) : <p className="muted">Nothing to discover on this {ATTACHABLE_LABELS[kind].toLowerCase()} yet.</p>}
      <p className="actions"><Link className="button secondary" href={`${p.base}/discoveries/new?on=${kind}:${id}`}>New discovery here</Link></p>
      {checks.ok && checks.value.map((c) => <Bands key={c.roll} p={p} check={c} />)}
    </section>
  );
}

/** F5d: one check at a thing, its bands in order, gaps shown as "reveals nothing". */
function Bands({ p, check }: { p: Place; check: ThingCheck }) {
  type Row = { from: number; to: number | null; band: ThingCheck["bands"][number] | null };
  const rows: Row[] = [];
  let next = Math.min(1, check.bands[0]?.from ?? 1);
  for (const b of check.bands) {
    if (b.from > next) rows.push({ from: next, to: b.from - 1, band: null });
    rows.push({ from: b.from, to: b.to, band: b });
    next = b.to === null ? Infinity : b.to + 1;
  }
  if (next !== Infinity) rows.push({ from: next, to: null, band: null });
  const span = (r: Row) => (r.to === null ? `${r.from} and up` : r.from === r.to ? `${r.from}` : `${r.from} to ${r.to}`);
  return (
    <div className="check-bands">
      <h4>{isModifierTarget(check.roll) ? targetLabel(check.roll) : check.roll} check</h4>
      <table>
        <thead><tr><th>Total</th><th>Reveals</th><th>When</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.from}>
              <td>{span(r)}</td>
              {r.band ? <><td><Link href={`${p.base}/discoveries/${r.band.discovery.id}`}>{r.band.discovery.name}</Link></td><td>{PATH_LABELS[r.band.path]}</td></>
                : <td colSpan={2} className="muted">Reveals nothing</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
