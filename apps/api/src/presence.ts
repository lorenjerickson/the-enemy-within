/**
 * F6P1 (as the old app's gameSessions: PRESENCE_MS): who has a run's lobby or play page open. A player's page checks in
 * every few seconds; they count as present until 15 seconds after the last. Kept by the API, not written to the run's
 * events (Loren, 2026-12-19); who was present is recorded once, when the GM begins.
 */
export const PRESENCE = Symbol("PRESENCE");

/** How long after a player's last check-in they still count as present (the old app's PRESENCE_MS). */
export const PRESENCE_MS = 15_000;

export class Presence {
  private readonly seen = new Map<string, Map<string, number>>();
  constructor(private readonly now: () => number = () => Date.now()) {}

  /** A player's page checked in. */
  mark(run: string, user: string): void {
    const at = this.seen.get(run) ?? new Map<string, number>();
    at.set(user, this.now());
    this.seen.set(run, at);
  }

  /** Who's present in a run now. */
  present(run: string): string[] {
    const since = this.now() - PRESENCE_MS;
    return [...(this.seen.get(run) ?? new Map<string, number>())].filter(([, t]) => t > since).map(([u]) => u);
  }
}
