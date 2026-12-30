import Link from "next/link";
import type { HeldList, WorldHome as Home } from "@wanderlust/contracts";
import { Chip, Icon, buttonClasses, type ChipTone } from "@wanderlust/ui";
import { api, must } from "../../../../../lib/api";
import { missingWords } from "../../../../../lib/guide";

type Tile = { key: string; label: string; href: string; count: string; chip: { tone: ChipTone; text: string } | null };

/** World home's tiles: each area's count and what's missing, for a first campaign (W1; Figma page 1, frame 2). */
function tiles(h: Home, w: string, holds: HeldList[]): Tile[] {
  const f = h.facts, b = `/worlds/${w}`;
  const optional = { tone: "muted" as const, text: "Optional" };
  const all: Tile[] = [
    { key: "locations", label: "Locations", href: `${b}/maps`, count: String(f.locations),
      chip: f.locations === 0 ? { tone: "amber", text: "None yet" } : f.locationsWithoutMap === f.locations ? { tone: "amber", text: "No map yet" } : null },
    { key: "inhabitants", label: "Characters and creatures", href: `${b}/characters`, count: String(f.charactersAndCreatures),
      chip: f.charactersAndCreatures === 0 ? { tone: "amber", text: "None yet" } : null },
    { key: "characterCreation", label: "Character creation", href: `${b}/professions`, count: f.characterCreation ? String(f.characterCreation) : "—",
      chip: f.characterCreation === 0 ? { tone: "amber", text: "Not set up" } : null },
    { key: "items", label: "Items", href: `${b}/items`, count: String(f.items), chip: f.items === 0 ? optional : null },
    { key: "discoveries", label: "Discoveries", href: `${b}/discoveries`, count: String(f.discoveries), chip: f.discoveries === 0 ? optional : null },
  ];
  // On a system of the designer's own, what it holds besides is what its World entity says.
  const own = holds.map((l) => ({ key: `holds-${l.key}`, label: l.label, href: `${b}/holds/${l.key}`, count: String(l.things.length), chip: null }));
  return f.ownSystem ? [all[0]!, ...own, all.at(-1)!] : all;
}

/**
 * World home (W1, GP22): the world and the system it's played on, the first thing a first campaign is missing, with
 * its one action, then each area's tile with its count and what's missing. The guide is in the drawer (layout).
 */
export default async function WorldHome({ params }: { params: Promise<{ w: string }> }) {
  const { w } = await params;
  const world = (await api()).world(w);
  // Opening a world starts it, and what its own rules make of that is on the page.
  const [home, started, holds, { own }] = await Promise.all([world.home().then(must), world.start().then(must), world.holds.lists().then(must), world.holds.own().then(must)]);
  // One thing the world itself has is a way into it.
  const to = (label: string) => { const b = own?.of.blanks.find((x) => x.label === label && x.type === "pick" && !x.many && !x.keys), id = b && own!.thing.values[b.key]; return typeof id === "string" ? `/worlds/${w}/things/${id}` : undefined; };
  const first = home.missing[0] ? missingWords(home.missing[0], w, home.unmapped, home.unlit) : null;
  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="m-0 text-display text-fg">{home.name}</h1>
        <p className="m-0 text-small text-fg-secondary">Played on {home.system.name}</p>
      </header>
      {started.world && (started.world.values.length > 0 || started.problem) && (
        <section aria-label={started.world.what} className="flex flex-col gap-2 rounded-[8px] border border-line bg-surface-1 px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="m-0 text-body-strong text-fg">{started.world.what}</h2>
            {own?.of.blanks.some((b) => b.type) && <Link href={`/worlds/${w}/fields`} className={buttonClasses()}>Edit</Link>}
          </div>
          {started.problem && <p role="alert" className="m-0 text-small text-fg">It couldn’t get ready: {started.problem}</p>}
          <dl className="m-0 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-small">
            {started.world.values.map((v) => <div key={v.name} className="contents"><dt className="text-fg-secondary">{v.name}</dt><dd className="m-0 text-fg">{to(v.name) ? <Link href={to(v.name)!}>{v.words}</Link> : v.words}</dd></div>)}
          </dl>
        </section>
      )}
      {first && (
        <section aria-label="What's missing first" className="flex items-center gap-4 rounded-[8px] border border-amber bg-amber-tint px-5 py-4">
          <Icon name="map" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <h2 className="m-0 text-body-strong text-fg">{first.title}</h2>
            <p className="m-0 text-small text-fg-secondary">{first.line}</p>
          </div>
          <Link href={first.href} className={buttonClasses("primary")}>{first.action}</Link>
        </section>
      )}
      <ul aria-label="What's in this world" className="m-0 grid list-none gap-3 p-0 md:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] xl:grid-cols-5">
        {tiles(home, w, holds).map((t) => (
          <li key={t.key}>
            <Link href={t.href} className="flex h-full flex-col gap-1.5 rounded-[8px] border border-line bg-surface-1 px-4 py-3.5 text-fg no-underline hover:bg-surface-2">
              <span className="text-label text-fg-secondary">{t.label}</span>
              <span className="text-numeric text-fg">{t.count}</span>
              {t.chip ? <Chip tone={t.chip.tone} className="self-start">{t.chip.text}</Chip> : <span className="h-5" />}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
