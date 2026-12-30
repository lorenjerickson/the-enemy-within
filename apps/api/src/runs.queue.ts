/**
 * Each run's queue (G0c EV8, EV8a): a run's commands are handled one at a time, in the order they came; different
 * runs' in parallel. Past the queue's cap, or a person's rate in a run, a command is refused at once ("busy") rather
 * than queued, so one stuck client can't starve a table. Each command's wait and handling time is measured; one over
 * its budget is logged with its type. Across servers the database's per-run lock keeps the one-writer rule (D20); this
 * queue keeps a server's own commands for a run from piling onto that lock. Figures are G0c's starting points.
 */
import { refused } from "@wanderlust/services";

export type QueueSettings = { cap: number; perPerson: number; perMs: number; budgetMs: number };
export const QUEUE_DEFAULTS: QueueSettings = { cap: 20, perPerson: 30, perMs: 10_000, budgetMs: 50 };
export type RunMetrics = { handled: number; failed: number; busy: number; waiting: number; maxWaitMs: number; maxTookMs: number; overBudget: number };

export const RUN_QUEUE = Symbol("run-queue");
const busy = () => refused("busy", "Busy, try again in a moment.");

export class RunQueue {
  private readonly tails = new Map<string, Promise<unknown>>();
  private readonly sent = new Map<string, number[]>();
  private readonly metrics = new Map<string, RunMetrics>();

  constructor(
    private readonly settings: QueueSettings = QUEUE_DEFAULTS,
    private readonly warn: (line: string) => void = (line) => console.warn(line),
    private readonly now: () => number = () => performance.now(),
  ) {}

  of(runId: string): RunMetrics {
    let m = this.metrics.get(runId);
    if (!m) this.metrics.set(runId, (m = { handled: 0, failed: 0, busy: 0, waiting: 0, maxWaitMs: 0, maxTookMs: 0, overBudget: 0 }));
    return m;
  }

  /** Runs `handle` when the run's earlier commands are done; refuses at once if the run or the person is past their limit. */
  run<T>(runId: string, userId: string, type: string, handle: () => Promise<T>): Promise<T> {
    const m = this.of(runId);
    const key = `${runId}|${userId}`;
    const t = this.now();
    const recent = (this.sent.get(key) ?? []).filter((s) => t - s < this.settings.perMs);
    if (m.waiting >= this.settings.cap || recent.length >= this.settings.perPerson) {
      m.busy += 1;
      return Promise.reject(busy());
    }
    this.sent.set(key, [...recent, t]);
    return this.next(runId, type, handle);
  }
  /** What follows from what the run already did, in its turn: nobody sent it, so no limit refuses it. */
  after<T>(runId: string, type: string, handle: () => Promise<T>): Promise<T> { return this.next(runId, type, handle); }
  /** Once everything the run has to do by now is done. */
  async settled(runId: string): Promise<void> { while (this.tails.has(runId)) await this.tails.get(runId); }

  private next<T>(runId: string, type: string, handle: () => Promise<T>): Promise<T> {
    const m = this.of(runId);
    m.waiting += 1;
    const queuedAt = this.now();
    const result = (this.tails.get(runId) ?? Promise.resolve()).then(async () => {
      const started = this.now();
      m.maxWaitMs = Math.max(m.maxWaitMs, started - queuedAt);
      try {
        const out = await handle();
        m.handled += 1;
        return out;
      } catch (e) {
        m.failed += 1;
        throw e;
      } finally {
        const took = this.now() - started;
        m.maxTookMs = Math.max(m.maxTookMs, took);
        if (took > this.settings.budgetMs) {
          m.overBudget += 1;
          this.warn(`run ${runId}: ${type} took ${Math.round(took)} ms (budget ${this.settings.budgetMs} ms)`);
        }
        m.waiting -= 1;
      }
    });
    const tail = result.catch(() => {});
    this.tails.set(runId, tail);
    void tail.then(() => {
      if (this.tails.get(runId) === tail) this.tails.delete(runId);
    });
    return result;
  }
}
