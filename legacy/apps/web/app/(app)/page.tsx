import { has } from "@tew/services/access";
import Link from "next/link";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { listPlayerCharacters } from "@/lib/characters";
import Logo from "@/app/Logo";
import { currentScope, services } from "@/lib/services";
import { newWorld } from "./dashboardActions";

/**
 * The dashboard (P5b-1; docs/work-areas.md): where everyone lands after logging in, and the only way between worlds,
 * campaigns and runs. A GM sees their worlds, each world's campaigns, each campaign's runs; a player sees their
 * characters, each in its run or in the Tavern. The last one opened is marked and listed first.
 */
export default async function Dashboard() {
  await connection();
  const user = await requireUser();
  const last = (await cookies()).get("last_visited")?.value ?? "";
  const badge = (key: string) => (last === key ? <span className="badge badge-primary badge-sm" data-last-visited>last visited</span> : null);
  const lastFirst = <T,>(xs: T[], key: (x: T) => string) => [...xs].sort((a, b) => Number(key(b) === last) - Number(key(a) === last));
  const worlds = services.worlds.dashboard(user);
  const session = has(user, "player") ? services.gameSessions.open(currentScope()) : undefined;
  const characters = has(user, "player") ? listPlayerCharacters(user.id) : [];
  const run1 = services.worlds.run(1), campaign1 = services.worlds.campaign(1), world1 = services.worlds.world(1);
  return (
    <div className="space-y-6 max-w-2xl">
      <Logo variant="wide" width={576} className="w-full max-w-xl h-auto" priority />
      <p>Welcome, {user.name}.</p>
      {has(user, "gm") && (
        <section className="space-y-3" data-gm-dashboard>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold">Your worlds</h2>
            <details className="ml-auto" data-new-world>
              <summary className="btn btn-primary btn-sm">New world</summary>
              <form action={newWorld} className="mt-2 space-y-2 rounded-box bg-base-200 p-3 w-80">
                <input name="name" required placeholder="Name" className="input input-sm w-full" />
                <textarea name="description" placeholder="What it is (optional)" className="textarea textarea-sm w-full" />
                <button className="btn btn-primary btn-sm">Create</button>
              </form>
            </details>
          </div>
          {worlds.length === 0 && <p className="opacity-70">No worlds yet.</p>}
          {lastFirst(worlds, (w) => `world:${w.world.id}`).map(({ world, campaigns }) => (
            <div key={world.id} className="rounded-box bg-base-200 p-4 space-y-2" data-world={world.id}>
              <div className="flex items-center gap-2">
                <Link href={`/open/world/${world.id}`} className="text-lg font-semibold link link-hover">{world.name}</Link>
                {badge(`world:${world.id}`)}
                <span className="ml-auto text-xs opacity-60">World</span>
              </div>
              {campaigns.length === 0 && <p className="text-sm opacity-60">No campaigns yet.</p>}
              <ul className="space-y-2 pl-4">
                {lastFirst(campaigns, (c) => `campaign:${c.campaign.id}`).map(({ campaign, runs }) => (
                  <li key={campaign.id} data-campaign={campaign.id}>
                    <div className="flex items-center gap-2">
                      <Link href={`/open/campaign/${campaign.id}`} className="font-medium link link-hover">{campaign.name}</Link>
                      {badge(`campaign:${campaign.id}`)}
                      <span className="ml-auto text-xs opacity-60">Campaign</span>
                    </div>
                    <ul className="pl-4">
                      {lastFirst(runs, (r) => `run:${r.id}`).map((r) => (
                        <li key={r.id} className="flex items-center gap-2" data-run={r.id}>
                          <Link href={`/open/run/${r.id}`} className="link link-hover">{r.name}</Link>
                          {badge(`run:${r.id}`)}
                          <span className="ml-auto text-xs opacity-60">Run</span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
      {has(user, "player") && (
        <section className="space-y-3" data-player-dashboard>
          <h2 className="text-xl font-semibold">Your characters</h2>
          {session && (
            <div className="rounded-box bg-base-200 p-4 flex items-center gap-4">
              <span>Session {session.number} {session.beganAt ? "is under way." : "is about to begin."}</span>
              <Link href="/open/play/1" className="btn btn-primary btn-sm ml-auto">Join</Link>
            </div>
          )}
          {characters.length === 0 && <p className="opacity-70">No characters yet.</p>}
          {/* Until runs have their own parties (P5b-5), every character is in Run 1; none is in the Tavern. */}
          <ul className="space-y-2">
            {characters.map((c) => (
              <li key={c.id} className="rounded-box bg-base-200 p-3 flex items-center gap-2" data-character={c.id}>
                <span className="font-semibold">{c.name}</span>
                <span className="text-sm opacity-70">{run1 && campaign1 && world1 ? `${world1.name} › ${campaign1.name} › ${run1.name}` : "in the Tavern"}</span>
                {badge("run:1")}
                <Link href="/open/play/1" className="btn btn-sm ml-auto">Open</Link>
              </li>
            ))}
          </ul>
          <h3 className="font-semibold">In the Tavern</h3>
          <p className="text-sm opacity-70">No one: every character is in a run.</p>
        </section>
      )}
    </div>
  );
}
