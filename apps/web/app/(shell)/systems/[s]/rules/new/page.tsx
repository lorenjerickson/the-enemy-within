import { notFound } from "next/navigation";
import { api, must } from "../../../../../../lib/api";
import { RuleEditor } from "../../../../../../components/V2Rule";

/** V2 (frame 4): Write a rule, from an event row: the event it reacts to, and what's in scope there. */
export default async function NewRule({ params, searchParams }: { params: Promise<{ s: string }>; searchParams: Promise<{ when?: string; who?: string; on?: string; is?: string }> }) {
  const { s } = await params;
  const { when, who, on, is } = await searchParams;
  if (!when) notFound();
  const c = (await api()).designer;
  const first = await c.ruleStart(s, when, who ?? "target");
  if (!first.ok) notFound();
  const creatures = first.value.scope.roles.filter((r) => r.kind === "creature" || r.kind === "character");
  const pick = creatures.some((r) => r.name === first.value.who) ? first.value.who : creatures[0]?.name;
  if (!pick) notFound();
  const start = pick === first.value.who ? first.value : await must(await c.ruleStart(s, when, pick));
  // V3b: "Write a rule on brine damage" from the Lists page starts with "if the damage type is brine".
  const field = on ? start.scope.fields.find((f) => f.name === on && f.choices?.includes(is ?? "")) : undefined;
  return <RuleEditor systemId={s} start={start} preset={field ? { left: { event: field.name }, is: "is", right: { choice: is! } } : undefined} />;
}
