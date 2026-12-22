import { api, must } from "../../../../../lib/api";
import { Guide } from "../../../../../components/Guide";
import { NewSystemForm } from "../../../../../components/V1System";
import { MAKE_A_SYSTEM_TITLE, systemSteps } from "../../../../../lib/guide";

/** V1 (Figma "Make a system of my own", frame 1): New system: the name, then "Start from": any system I have access to, or nothing. */
export default async function NewSystem() {
  const points = await must(await (await api()).designer.startingPoints());
  return (
    <div className="flex h-full min-h-0">
      <main className="m-0 flex min-w-0 max-w-none flex-1 flex-col gap-6 px-4 pt-4 pb-6 md:px-12 md:pt-11">
        <h1 className="m-0 text-display text-fg">A new system</h1>
        <NewSystemForm points={points} />
      </main>
      <Guide title={MAKE_A_SYSTEM_TITLE} steps={systemSteps(false)} />
    </div>
  );
}
