import Link from "next/link";
import { Card, CardGrid, EmptyState, PageHeader, buttonClasses } from "@wanderlust/ui";
import { api, must } from "../../../../lib/api";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** V1: Systems, for a system designer: my systems as cards, newest first; New system. */
export default async function Systems() {
  const mine = await must(await (await api()).designer.mine());
  const create = <Link href="/systems/new" className={buttonClasses("primary")}>New system</Link>;
  return (
    <div className="flex flex-col gap-5 px-4 pt-5 pb-6 md:px-7">
      <PageHeader title="Systems" description={plural(mine.length, "system")} actions={create} />
      {mine.length === 0 ? (
        <EmptyState title="No systems yet" glyph="dice">A system is what a world is played on: its kinds of things, what can happen to them, and the rules that follow. Start one from nothing, or from a system you know.</EmptyState>
      ) : (
        <CardGrid label="My systems">
          {mine.map((s) => (
            <Card key={s.id} link={Link} href={`/systems/${s.id}`} title={s.name} glyph="dice"
              description={`${s.startedFrom ? `Started from ${s.startedFrom.name}. ` : "Started from nothing. "}${plural(s.attributes, "attribute")}, ${plural(s.rules, "rule")}.`} />
          ))}
        </CardGrid>
      )}
    </div>
  );
}
