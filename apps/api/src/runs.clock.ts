/**
 * The seconds of active actions: one beat a second for each run that has any, all of a run's actions together. It
 * remembers nothing (what's active is in the run's log), so after a restart it goes on as soon as anyone looks at the run.
 */
import { Inject, Injectable, type OnModuleDestroy } from "@nestjs/common";
import { SECOND } from "./deps.ts";

@Injectable()
export class ActionClock implements OnModuleDestroy {
  /** By run: the wait for its next second, or nothing while one is being worked out. */
  private readonly going = new Map<string, ReturnType<typeof setTimeout> | null>();
  private readonly asked = new Set<string>();
  private stopped = false;
  constructor(@Inject(SECOND) private readonly ms: number | null) {}

  /** Lets seconds pass in this run, the first at once, until `second` says nothing is active. */
  keep(run: string, second: () => Promise<boolean>) {
    if (this.ms === null || this.stopped) return;
    if (this.going.has(run)) { if (this.going.get(run) === null) this.asked.add(run); return; }
    const every = this.ms;
    const beat = async () => {
      const began = Date.now();
      this.going.set(run, null);
      this.asked.delete(run);
      const more = await second().catch((e) => { console.error(`run ${run}: a second of its actions failed`, e); return false; });
      // Asked for while the last one was being worked out: something may have begun since.
      if (this.stopped || !(more || this.asked.has(run))) { this.going.delete(run); return; }
      this.going.set(run, setTimeout(() => void beat(), Math.max(0, began + every - Date.now())));
    };
    void beat();
  }

  onModuleDestroy() {
    this.stopped = true;
    for (const t of this.going.values()) if (t) clearTimeout(t);
    this.going.clear();
  }
}
