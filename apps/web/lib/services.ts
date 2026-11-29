import { calendarService } from "@tew/services/calendar";
import { SINGLE, type CampaignScope } from "@tew/services/scope";
import { sqliteCalendar } from "@/lib/db/calendarRepository";

/**
 * The application services, built on the SQLite repositories (productization Phase 2). Server actions and pages call
 * these, never lib/db; areas move here one at a time (docs/productization.md).
 */
export const services = {
  calendar: calendarService(sqliteCalendar),
};

/** The world and campaign a request is in: today's only one, until campaigns can be chosen (Phase 7). */
export const currentScope = (): CampaignScope => SINGLE;
