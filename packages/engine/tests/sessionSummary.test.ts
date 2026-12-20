import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize } from "../src/sessionSummary.ts";
import type { RunEvent } from "../src/run.ts";

test("F6P3: a session's summary in the old app's sections and words, leaving out the empty ones", () => {
  const events = [
    { type: "RunCreated", name: "Night at the inn", startsAt: 28800 },
    { type: "CharacterHealthRolled", id: "c1", name: "Wren", dice: "1d10", rolls: [9], plus: 1, max: 10 },
    { type: "DiscoveryRevealed", reveal: "r0", discovery: "d1", name: "The cellar key", to: ["c1"], revealer: null, how: "gm", given: [] },
    { type: "SessionOpened", session: 1 },
    { type: "Attended", player: "u1", name: "Wren", how: "here" },
    { type: "Attended", player: "u2", name: "Ada", how: "played-for" },
    { type: "Attended", player: "u3", name: "Bo", how: "kept-out" },
    { type: "SessionBegun", session: 1 },
    { type: "ClockAdvanced", seconds: 5400, to: 34200 },
    { type: "DiscoveryRevealed", reveal: "r1", discovery: "d1", name: "The cellar key", to: ["c1", "c2", "c3"], revealer: null, how: "gm", given: [] },
    { type: "RunObjectiveWritten", id: "o1", made: true, fields: { name: "Find the smuggler" }, gmFields: {}, links: [] },
    { type: "RunObjectiveWritten", id: "o2", made: true, fields: { name: "Pay the toll" }, gmFields: {}, links: [] },
    { type: "ObjectiveAssigned", objective: "o2", name: "Pay the toll", to: null, by: null },
    { type: "ObjectiveAssigned", objective: "o3", name: "Rescue the miller", to: null, by: null },
    { type: "ObjectiveSettled", objective: "o3", name: "Rescue the miller", outcome: "succeeded", by: null },
    { type: "CharacterHealthSet", id: "c1", name: "Wren", how: "damage", amount: 6, current: 4, temporary: 0 },
    { type: "CharacterHealthSet", id: "c2", name: "Ada", how: "damage", amount: 8, current: 0, temporary: 0 },
  ] as unknown as RunEvent[];
  const names = new Map([["c1", "Wren"], ["c2", "Ada"], ["c3", "Bo"]]);
  assert.deepEqual(summarize(events, names), [
    { heading: "Time", lines: ["Day 1, 08:00 to Day 1, 09:30 (1 h 30 m of game time)."] },
    { heading: "Attendance", lines: ["Checked in: Wren.", "Played by the GM: Ada.", "Sat out: Bo."] },
    { heading: "Discoveries", lines: ["The cellar key: revealed to Ada and Bo."] },
    { heading: "Objectives", lines: ["Find the smuggler: new (not yet revealed).", "Pay the toll: new, and revealed.", "Rescue the miller: revealed.", "Rescue the miller: succeeded."] },
    { heading: "Characters", lines: ["Wren: health 10 to 4.", "Ada fell (health 8 to 0)."] },
  ]);
  assert.deepEqual(summarize(events.slice(0, 8), names), [{ heading: "Time", lines: ["No game time passed (Day 1, 08:00)."] }, { heading: "Attendance", lines: ["Checked in: Wren.", "Played by the GM: Ada.", "Sat out: Bo."] }]);
  assert.deepEqual(summarize(events.slice(0, 4)), [], "no session begun, nothing to summarise");
});
