import { calendarService } from "@tew/services/calendar";
import { gameSessionsService } from "@tew/services/gameSessions";
import { usersService } from "@tew/services/users";
import { SINGLE, type CampaignScope } from "@tew/services/scope";
import { sqliteCalendar } from "@/lib/db/calendarRepository";
import { sqliteUsers } from "@/lib/db/usersRepository";
import { sqliteGameSessions } from "@/lib/db/gameSessionsRepository";

/**
 * The application services, built on the SQLite repositories (productization Phase 2). Server actions and pages call
 * these, never lib/db; areas move here one at a time (docs/productization.md).
 */
const calendar = calendarService(sqliteCalendar);

export const services = {
  calendar,
  users: usersService(sqliteUsers),
  gameSessions: gameSessionsService(sqliteGameSessions, calendar),
};

/** The world and campaign a request is in: today's only one, until worlds and campaigns can be chosen (Phase 5b). */
export const currentScope = (): CampaignScope => SINGLE;
