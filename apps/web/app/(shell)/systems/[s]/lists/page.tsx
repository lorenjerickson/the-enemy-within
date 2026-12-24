import { api, must } from "../../../../../lib/api";
import { ListValues, ShownList, type Carrier } from "../../../../../components/V3bLists";
import { Measurement } from "../../../../../components/V4aMeasurement";

/** V3b (frame 9): the system's own lists: damage types to change; durations and what modifiers change shown until effects. */
export default async function Lists({ params }: { params: Promise<{ s: string }> }) {
  const { s } = await params;
  const sys = await must(await (await api()).designer.system(s));
  // The event a rule on a damage type is written from: the first that carries one, about a character.
  const carriers: Carrier[] = sys.kinds.flatMap((k) => k.events.flatMap((e) => e.fields.filter((f) => f.type.replace("?", "") === "damageType")
    .map((f) => ({ event: e.name, phrase: e.phrase, field: f.field, who: e.roles.find((r) => r.kind === "character" && !r.optional)?.role ?? "target" }))));
  const carrier = carriers.find((c) => c.event === "DamageDealt") ?? carriers[0];
  return (
    <div className="flex max-w-[1100px] flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="m-0 text-display text-fg">Lists</h1>
        <p className="m-0 text-small text-fg-secondary">What {sys.name}&apos;s values are chosen from. Each damage type says what uses it.</p>
      </header>
      <div className="grid items-start gap-4 md:grid-cols-[1fr_1fr]">
        <div className="flex flex-col gap-4">
          <ListValues system={sys} list="damageType" carrier={carrier} />
          {sys.enums.filter((e) => e.mine).map((e) => <ListValues key={e.id} system={sys} list={e.id} />)}
        </div>
        <div className="flex flex-col gap-4">
          {sys.lists.filter((l) => l.id === "durationUnit").map((l) => <ShownList key={l.id} list={l} />)}
          <Measurement system={sys} />
          {sys.lists.filter((l) => !l.editable && l.id !== "durationUnit").map((l) => <ShownList key={l.id} list={l} />)}
        </div>
      </div>
    </div>
  );
}
