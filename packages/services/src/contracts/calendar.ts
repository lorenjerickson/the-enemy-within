import { test } from "node:test";
import assert from "node:assert/strict";
import type { CalendarRepository } from "../calendar.ts";
import type { CampaignScope } from "../scope.ts";

/**
 * What every CalendarRepository must do, whatever stores it (SQLite now, PostgreSQL from Phase 5). Call it from an
 * implementation's test file with a fresh repository; it leaves the clock at 0 and no timers behind.
 */
export function calendarContract(name: string, repo: () => CalendarRepository, scope: CampaignScope): void {
  const fresh = () => { const r = repo(); r.setGameTime(scope, 0); r.saveTimers(scope, []); return r; };

  test(`${name}: the clock keeps what it's set to, and never goes below 0`, () => {
    const r = fresh();
    assert.equal(r.gameTime(scope), 0);
    r.setGameTime(scope, 90.5);
    assert.equal(r.gameTime(scope), 90.5);
    r.setGameTime(scope, -10);
    assert.equal(r.gameTime(scope), 0);
  });

  test(`${name}: timers come back by name, with the campaign; saving replaces them all`, () => {
    const r = fresh();
    r.saveTimers(scope, [{ name: "torch", started: 10, duration: 60 }, { name: "curse", started: 0, duration: null }]);
    assert.deepEqual(r.timers(scope), [
      { campaignId: scope.campaignId, name: "curse", started: 0, duration: null },
      { campaignId: scope.campaignId, name: "torch", started: 10, duration: 60 },
    ]);
    r.saveTimers(scope, [{ name: "torch", started: 10, duration: 30 }]);
    assert.deepEqual(r.timers(scope), [{ campaignId: scope.campaignId, name: "torch", started: 10, duration: 30 }]);
    r.saveTimers(scope, []);
    assert.deepEqual(r.timers(scope), []);
  });
}
