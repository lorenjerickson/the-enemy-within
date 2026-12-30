"use client";
import { Button } from "@wanderlust/ui";
import type { Back, Ways } from "../lib/level-ways";

/** Where each way off a level leads, and what comes to it from another: one way, or with the way back missing, which can be added from either level. `go`: leaves for one of the world's things, with one on it open. */
export function LevelWays({ level, ways: { ways, coming }, busy, add, go }: { level: string; ways: Ways; busy: boolean; add: (b: Back) => void; go: (thing: string, on?: string) => void }) {
  if (!ways.length && !coming.length) return null;
  const to = (name: string, thing: string, on?: string) => <button type="button" className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-fg underline" onClick={() => go(thing, on)}>{name}</button>;
  const fix = (b: Back | undefined) => b && <Button type="button" disabled={busy} onClick={() => add(b)}>Add it at the same position</Button>;
  const row = "m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-fg-secondary";
  return (
    <section aria-label="Ways to other levels" className="flex flex-col gap-1.5">
      <h3 className="m-0 text-label text-fg-secondary">Ways to other levels</h3>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {ways.map((w) => <li key={w.id} className={row}><span>
          {!w.to ? <>{to(w.name, level, w.id)} doesn’t lead anywhere yet.</>
            : w.out === null ? <>{to(w.name, level, w.id)} leads to {to(w.to.name, w.to.id)}, but it isn’t on the picture yet.</>
            : w.out === "missing" ? <>{to(w.name, level, w.id)} leads to {to(w.to.name, w.to.id)}. <strong className="text-danger">The way back is missing.</strong></>
            : w.by ? <>{to(w.name, level, w.id)} leads to {to(w.to.name, w.to.id)}, and comes out at {to(w.by.name, w.to.id, w.by.id)}.</>
            : <>{to(w.name, level, w.id)} leads one way to {to(w.to.name, w.to.id)}, and lands at the same position there.</>}
        </span>{fix(w.back)}</li>)}
        {coming.map((c) => <li key={c.id} className={row}><span>{to(c.name, c.from.id, c.id)} on {to(c.from.name, c.from.id)} {c.back ? <>leads here. <strong className="text-danger">The way back is missing.</strong></> : "leads here one way. Where it lands is on the picture."}</span>{fix(c.back)}</li>)}
      </ul>
    </section>
  );
}
