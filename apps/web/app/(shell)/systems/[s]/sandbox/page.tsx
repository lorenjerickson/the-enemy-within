import { notFound } from "next/navigation";
import { api, must } from "../../../../../lib/api";
import { Sandbox } from "../../../../../components/V2Rule";

/** V2 (J4, SD6): Try it: the system's sandbox, opened on an event (the rule's, from its examples). */
export default async function SystemSandbox({ params, searchParams }: { params: Promise<{ s: string }>; searchParams: Promise<{ when?: string; on?: string; is?: string }> }) {
  const { s } = await params;
  const c = (await api()).designer;
  const sys = await must(await c.system(s));
  // V3: what can happen to any kind, in the system's words; a sample of each kind of my own an event needs.
  const events = [...new Map(sys.kinds.flatMap((k) => k.events).map((e) => [e.name, { name: e.name, phrase: e.phrase }])).values()];
  const q = await searchParams;
  const when = q.when ?? sys.written[0]?.when ?? events[0]?.name;
  if (!when || !events.some((e) => e.name === when)) notFound();
  const start = await must(await c.ruleStart(s, when, "target"));
  const defaults = Object.fromEntries(sys.sample.attributes.map((a) => [a.name, a.value]));
  const kinds = sys.kinds.filter((k) => k.mine).map((k) => ({ id: k.id, name: k.name, numbers: k.fields.filter((f) => f.type === "int").map((f) => f.name) }));
  return <Sandbox systemId={s} start={start} events={events} defaults={defaults} kinds={kinds} preset={q.on && q.is ? { [q.on]: q.is } : undefined} />;
}
