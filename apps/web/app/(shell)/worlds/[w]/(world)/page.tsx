import { api, must } from "../../../../../lib/api";
import { shown } from "../../../../../lib/held";
import { ListTiles, WorldNow } from "../../../../../components/WorldNow";

/** A world's home: what its system's World has, once its own rules have heard it's ready, and the way into each of its lists. */
export default async function WorldHome({ params }: { params: Promise<{ w: string }> }) {
  const { w } = await params, world = (await api()).world(w), base = `/worlds/${w}`;
  const [started, lists, { own }] = await Promise.all([world.start().then(must), world.holds.lists().then(must), world.holds.own().then(must)]);
  return (
    <section className="flex flex-col gap-4">
      <WorldNow base={base} now={started.world} problem={started.problem} own={own} />
      <ListTiles base={base} label="What’s in this world" lists={shown(lists)} />
    </section>
  );
}
