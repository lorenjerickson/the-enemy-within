import { services } from "@/lib/services";

/** A world's overview (P5b-2a): its name and description for now. */
export default async function WorldOverview({ params }: { params: Promise<{ world: string }> }) {
  const world = services.worlds.world(Number((await params).world))!;
  return (
    <section className="max-w-2xl space-y-2">
      <h2 className="text-xl font-semibold">{world.name}</h2>
      <p className="text-sm opacity-70">{world.description || "The world's definitions: its catalogue, bestiary, professions, effects, scripts and maps. Every campaign in it builds on these."}</p>
    </section>
  );
}
