import { services } from "@/lib/services";
import { latestWorldVersion } from "@/lib/db/versions";
import { publishWorldVersion } from "@/app/(app)/world/versionActions";

/** A world's overview (P5b-2a): its name and description, and its published versions (P5b-7a). */
export default async function WorldOverview({ params }: { params: Promise<{ world: string }> }) {
  const world = services.worlds.world(Number((await params).world))!;
  const latest = latestWorldVersion(world.id);
  return (
    <section className="max-w-2xl space-y-2">
      <h2 className="text-xl font-semibold">{world.name}</h2>
      <p className="text-sm opacity-70">{world.description || "The world's definitions: its catalogue, bestiary, professions, effects, scripts and maps. Every campaign in it builds on these."}</p>
      <div className="flex items-center gap-3 pt-2" data-world-version>
        <span className="text-sm">{latest === undefined ? "Not published yet" : `Latest version: ${latest}`}</span>
        <form action={publishWorldVersion.bind(null, world.id)}>
          <button className="btn btn-primary btn-sm">Publish version</button>
        </form>
      </div>
    </section>
  );
}
