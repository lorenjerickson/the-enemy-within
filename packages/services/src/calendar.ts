import type { Timer } from "@tew/domain";
import type { CampaignScope } from "./scope.ts";

/** A timer as it's saved: the campaign comes from the scope. */
export type TimerSpec = Omit<Timer, "campaignId">;

/**
 * A campaign's clock and timers, as stored (the calendar service, A3, holds the rules over them).
 * Contract: contracts/calendar.ts; SQLite: apps/web/lib/db/calendarRepository.ts.
 */
export interface CalendarRepository {
  /** Game minutes since the campaign began (0 if it never moved). */
  gameTime(scope: CampaignScope): number;
  /** Sets the clock; it never goes below 0. */
  setGameTime(scope: CampaignScope, minutes: number): void;
  /** The campaign's timers, by name. */
  timers(scope: CampaignScope): Timer[];
  /** Replaces all the campaign's timers (scripts load them all, change them and save them back). */
  saveTimers(scope: CampaignScope, timers: TimerSpec[]): void;
}
