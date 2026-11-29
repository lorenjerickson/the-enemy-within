import type { CalendarRepository } from "@tew/services/calendar";
import { assertSingle } from "@tew/services/scope";
import { getGameTime, listTimers, saveTimers, setGameTime } from "@/lib/db/calendar";

/** The calendar in SQLite: today's one campaign (any other scope is refused until Phase 5). */
export const sqliteCalendar: CalendarRepository = {
  gameTime(scope) { assertSingle(scope); return getGameTime(); },
  setGameTime(scope, minutes) { assertSingle(scope); setGameTime(minutes); },
  timers(scope) { assertSingle(scope); return listTimers().map((t) => ({ campaignId: scope.campaignId, ...t })); },
  saveTimers(scope, timers) { assertSingle(scope); saveTimers(timers); },
};
