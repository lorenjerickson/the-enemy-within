import { notFound } from "next/navigation";
import { api, must } from "../../../../../lib/api";
import { Sandbox } from "../../../../../components/V2Rule";

/** V2 (J4, SD6): Try it: the system's sandbox, opened on an event (the rule's, from its examples). */
export default async function SystemSandbox({ params, searchParams }: { params: Promise<{ s: string }>; searchParams: Promise<{ when?: string }> }) {
  const { s } = await params;
  const c = (await api()).designer;
  const sys = await must(await c.system(s));
  const events = sys.kinds.find((k) => k.id === "character")?.events.map((e) => e.name) ?? [];
  const when = (await searchParams).when ?? sys.written[0]?.when ?? events[0];
  if (!when || !events.includes(when)) notFound();
  const start = await must(await c.ruleStart(s, when, "target"));
  const defaults = Object.fromEntries(sys.sample.attributes.map((a) => [a.name, a.value]));
  return <Sandbox key={when} systemId={s} start={start} events={events} defaults={defaults} />;
}
