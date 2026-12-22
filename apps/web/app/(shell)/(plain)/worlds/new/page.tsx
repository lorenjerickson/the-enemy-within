import { NO_WORLD } from "@wanderlust/domain";
import { api, must } from "../../../../../lib/api";
import { Guide } from "../../../../../components/Guide";
import { NewWorldForm } from "../../../../../components/NewWorldForm";
import { BUILD_A_WORLD_TITLE, worldPart, worldSteps } from "../../../../../lib/guide";

/** W1 (Figma page 1, frame 1): New world: the name, then "Played on": the platform's shared systems as cards. */
export default async function NewWorld() {
  const systems = await must(await (await api()).systems());
  return (
    <div className="flex h-full min-h-0">
      <main className="m-0 flex min-w-0 max-w-none flex-1 flex-col gap-6 px-4 pt-4 pb-6 md:px-12 md:pt-11">
        <h1 className="m-0 text-display text-fg">A new world</h1>
        <NewWorldForm systems={systems} />
      </main>
      <Guide title={BUILD_A_WORLD_TITLE} part={worldPart} steps={worldSteps(NO_WORLD)} />
    </div>
  );
}
