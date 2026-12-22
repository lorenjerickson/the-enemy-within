import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClasses } from "@wanderlust/ui";
import { api, must } from "../../../../../../lib/api";
import { CharacterAttributes } from "../../../../../../components/V1System";
import { KindData, KindEvents } from "../../../../../../components/V3Kind";
import { fieldWords } from "../../../../../../lib/kinds";

const words = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
const nice = (s: string) => { const w = words(s); return w.charAt(0).toUpperCase() + w.slice(1); };
/** A data type in a designer's words: "list<effectInstance>" is "a list of effect instance". */
const typeWords = (t: string): string => {
  const list = /^list<(.+)>$/.exec(t);
  if (list) return `a list of ${typeWords(list[1]!)}`;
  if (t.endsWith("?")) return `${typeWords(t.slice(0, -1))}, optional`;
  if (t.startsWith("{")) return "a group of values";
  if (t === "int") return "a number";
  if (t.startsWith("map<")) return "a value for each";
  return words(t);
};
const article = (w: string) => (/^[aeiou]/.test(w) ? "an" : "a");

/** V1 (frame 2): what a kind is made of: its data and what can happen to it. Only the character's attributes change in V1. */
export default async function Kind({ params, searchParams }: { params: Promise<{ s: string; k: string }>; searchParams: Promise<{ added?: string }> }) {
  const { s, k } = await params;
  const { added } = await searchParams;
  const sys = await must(await (await api()).designer.system(s));
  const kind = sys.kinds.find((x) => x.id === k);
  if (!kind) notFound();
  const data = kind.fields.filter((f) => !(k === "character" && f.name === "attributes"));
  const unruled = kind.events.find((e) => !e.rules);
  // V3: on a kind of my own, the next thing to do: its data, then what can happen to it, then a rule on that.
  const next = !kind.mine ? null : !kind.fields.length ? { line: `${added ? `${kind.name} added. ` : ""}Next: give every ${words(kind.name)} its data.`, href: null }
    : !kind.events.length ? { line: `${kind.name} has data. Next: say what can happen to ${article(words(kind.name))} ${words(kind.name)}.`, href: null }
    : unruled ? { line: `${kind.name} has data and something that can happen to it. Next: write a rule on "${unruled.phrase}".`, href: `/systems/${s}/rules/new?when=${encodeURIComponent(unruled.name)}`, label: "Write a rule" }
    : { line: `Every event on ${words(kind.name)} has a rule. Next: try it with a sample ${words(kind.name)}.`, href: `/systems/${s}/sandbox?when=${encodeURIComponent(kind.events[0]!.name)}`, label: "Try it" };
  return (
    <div className="flex max-w-[1100px] flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="m-0 text-display text-fg">{kind.name}</h1>
        <p className="m-0 text-small text-fg-secondary">{kind.mine ? `What ${article(words(kind.name))} ${words(kind.name)} is in ${sys.name}: a kind of my own.` : `What ${article(words(k))} ${words(k)} is in ${sys.name}. Every ${words(k)} has this data, including the ones a GM places.`}</p>
      </header>
      {k === "character" && <CharacterAttributes system={sys} />}
      {k === "character" && sys.written.length > 0 && (
        <section aria-labelledby="mine-h" className="flex flex-col rounded-[8px] border border-line bg-surface-1 px-4 py-3">
          <h2 id="mine-h" className="m-0 mb-1 text-body-strong text-fg">Rules I wrote</h2>
          <ul className="m-0 list-none p-0">
            {sys.written.map((r) => (
              <li key={r.id} className="flex items-center justify-between border-b border-line-subtle py-2 last:border-0">
                <Link href={`/systems/${s}/rules/${encodeURIComponent(r.id)}`} className="text-body text-fg underline-offset-2 hover:underline">{r.name}</Link>
                <span className="text-small text-fg-muted">reacts to {sys.kinds.flatMap((x) => x.events).find((e) => e.name === r.when)?.phrase ?? words(r.when)} · {r.examples === 0 ? "no examples yet" : `${r.passing} of ${r.examples} examples pass`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {kind.mine ? <KindData system={sys} kind={k} /> : (
          <section aria-labelledby="data-h" className="flex flex-col rounded-[8px] border border-line bg-surface-1 px-4 py-3">
            <h2 id="data-h" className="m-0 mb-1 text-body-strong text-fg">{k === "character" ? "Its other data" : "Data"}</h2>
            {data.length === 0 ? <p className="m-0 py-2 text-small text-fg-muted">None yet.</p> : (
              <ul className="m-0 list-none p-0">
                {data.map((f) => (
                  <li key={f.name} className="flex items-center justify-between border-b border-line-subtle py-2 last:border-0">
                    <span className="text-body text-fg">{nice(f.name)}</span><span className="text-small text-fg-muted">{f.link || f.type === "enum" || sys.kinds.some((x) => x.id === f.type.replace(/\?$/, "")) ? fieldWords({ ...f, type: f.type.replace(/\?$/, "") }, sys.kinds) + (f.type.endsWith("?") ? ", optional" : "") : typeWords(f.type)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="m-0 pt-2 text-small text-fg-muted">This kind came with the system you started from; changing its data comes in a later step.</p>
          </section>
        )}
        <KindEvents system={sys} kind={k} platform={k === "character" ? sys.platformEvents : []} />
      </div>
      {next && (
        <div className="flex items-center justify-between gap-3 rounded-[8px] border border-line bg-surface-2 px-4 py-3">
          <p role="status" className="m-0 text-small text-fg">{next.line}</p>
          {next.href && <Link href={next.href} className={buttonClasses("secondary")}>{"label" in next ? next.label : "Write a rule"}</Link>}
        </div>
      )}
    </div>
  );
}
