import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClasses } from "@wanderlust/ui";
import { api, must } from "../../../../../../lib/api";
import { CharacterAttributes } from "../../../../../../components/V1System";

const words = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
const nice = (s: string) => { const w = words(s); return w.charAt(0).toUpperCase() + w.slice(1); };
/** A data type in a designer's words: "list<effectInstance>" is "a list of effect instance". */
const typeWords = (t: string): string => {
  const list = /^list<(.+)>$/.exec(t);
  if (list) return `a list of ${typeWords(list[1]!)}`;
  if (t.endsWith("?")) return `${typeWords(t.slice(0, -1))}, optional`;
  if (t.startsWith("{")) return "a group of values";
  if (t === "int") return "number";
  if (t.startsWith("map<")) return "a value for each";
  return words(t);
};
const article = (w: string) => (/^[aeiou]/.test(w) ? "an" : "a");
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** V1 (frame 2): what a kind is made of: its data and what can happen to it. Only the character's attributes change in V1. */
export default async function Kind({ params }: { params: Promise<{ s: string; k: string }> }) {
  const { s, k } = await params;
  const sys = await must(await (await api()).designer.system(s));
  const kind = sys.kinds.find((x) => x.id === k);
  if (!kind) notFound();
  const events = k === "character" ? [...kind.events.map((e) => ({ ...e, platform: false })), ...sys.platformEvents.map((e) => ({ ...e, platform: true }))] : kind.events.map((e) => ({ ...e, platform: false }));
  const data = kind.fields.filter((f) => !(k === "character" && f.name === "attributes"));
  return (
    <div className="flex max-w-[1100px] flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="m-0 text-display text-fg">{nice(k)}</h1>
        <p className="m-0 text-small text-fg-secondary">What {article(words(k))} {words(k)} is in {sys.name}. Every {words(k)} has this data, including the ones a GM places.</p>
      </header>
      {k === "character" && <CharacterAttributes system={sys} />}
      {k === "character" && sys.written.length > 0 && (
        <section aria-labelledby="mine-h" className="flex flex-col rounded-[8px] border border-line bg-surface-1 px-4 py-3">
          <h2 id="mine-h" className="m-0 mb-1 text-body-strong text-fg">Rules I wrote</h2>
          <ul className="m-0 list-none p-0">
            {sys.written.map((r) => (
              <li key={r.id} className="flex items-center justify-between border-b border-line-subtle py-2 last:border-0">
                <Link href={`/systems/${s}/rules/${encodeURIComponent(r.id)}`} className="text-body text-fg underline-offset-2 hover:underline">{r.name}</Link>
                <span className="text-small text-fg-muted">reacts to {words(r.when)} · {r.examples === 0 ? "no examples yet" : `${r.passing} of ${r.examples} examples pass`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="data-h" className="flex flex-col rounded-[8px] border border-line bg-surface-1 px-4 py-3">
          <h2 id="data-h" className="m-0 mb-1 text-body-strong text-fg">{k === "character" ? "Its other data" : "Data"}</h2>
          {data.length === 0 ? <p className="m-0 py-2 text-small text-fg-muted">None yet.</p> : (
            <ul className="m-0 list-none p-0">
              {data.map((f) => (
                <li key={f.name} className="flex items-center justify-between border-b border-line-subtle py-2 last:border-0">
                  <span className="text-body text-fg">{nice(f.name)}</span><span className="text-small text-fg-muted">{typeWords(f.type)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="m-0 pt-2 text-small text-fg-muted">Changing this data comes in a later step.</p>
        </section>
        <section aria-labelledby="events-h" className="flex flex-col rounded-[8px] border border-line bg-surface-1 px-4 py-3">
          <h2 id="events-h" className="m-0 mb-1 text-body-strong text-fg">What happens to {article(words(k))} {words(k)}</h2>
          {events.length === 0 ? <p className="m-0 py-2 text-small text-fg-muted">Nothing yet.</p> : (
            <ul className="m-0 list-none p-0">
              {events.map((e) => (
                <li key={e.name} className="flex items-center justify-between py-1.5">
                  <span className="text-body text-fg">{words(e.name)}</span>
                  <span className="flex items-center gap-1.5">
                    {!e.platform && <Link href={`/systems/${s}/rules/new?when=${encodeURIComponent(e.name)}`} className={buttonClasses("ghost", "h-7 px-2 text-small")} aria-label={`Write a rule on ${words(e.name)}`}>Write a rule</Link>}
                    {e.platform && <span className="rounded-[4px] bg-surface-3 px-1.5 py-0.5 text-small text-fg-muted">Platform</span>}
                    <span className={e.rules ? "rounded-[4px] bg-teal-tint px-1.5 py-0.5 text-small text-teal" : "rounded-[4px] bg-surface-3 px-1.5 py-0.5 text-small text-fg-muted"}>{e.rules ? plural(e.rules, "rule") : "no rules"}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
