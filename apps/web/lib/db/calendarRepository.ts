import type { CalendarRepository } from "@tew/services/calendar";
import { knownRun } from "@/lib/db/worldsRepository";
import { getGameTime, listTimers, saveTimers, setGameTime } from "@/lib/db/calendar";

/** A run's calendar and timers in SQLite (P5b-7d-1). */
export const sqliteCalendar: CalendarRepository = {
  gameTime(scope) { knownRun(scope); return getGameTime(scope); },
  setGameTime(scope, minutes) { knownRun(scope); setGameTime(scope, minutes); },
  timers(scope) { knownRun(scope); return listTimers(scope).map((t) => ({ campaignId: scope.campaignId, ...t })); },
  saveTimers(scope, timers) { knownRun(scope); saveTimers(scope, timers); },
};
