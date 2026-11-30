import { test } from "node:test";
import assert from "node:assert/strict";
import type { ScriptTrigger, VarValue } from "@tew/domain";
import { calendarService } from "../src/calendar.ts";
import { scriptStateContract } from "../src/contracts/scriptState.ts";
import { scriptStateService, type ScriptStateRepository } from "../src/scriptState.ts";
import { SINGLE } from "../src/scope.ts";

/** Scripts' state in memory (it keeps the contract like any other repository). */
function memoryScriptState(): ScriptStateRepository {
  let vars: Record<string, VarValue> = {};
  const triggers: ScriptTrigger[] = [];
  const find = (id: number) => triggers.find((t) => t.id === id);
  return {
    vars: () => ({ ...vars }),
    saveVars: (_s, v) => void (vars = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null))),
    addTrigger(scope, t) {
      const id = triggers.length + 1;
      triggers.push({ ...t, id, campaignId: scope.campaignId, prelude: [...t.prelude], watches: { ...t.watches }, heldAtLastCheck: false, fired: null, error: null });
      return id;
    },
    triggers: () => triggers.map((t) => ({ ...t })),
    activeTriggers: () => triggers.filter((t) => t.error === null).map((t) => ({ ...t })),
    recordCheck: (_s, id, held, watches, firedAt) => { const t = find(id); if (t) Object.assign(t, { heldAtLastCheck: held, watches: { ...watches }, fired: firedAt ?? t.fired }); },
    failTrigger: (_s, id, error) => { const t = find(id); if (t) t.error = error; },
    deleteTrigger: (_s, id) => { const i = triggers.findIndex((t) => t.id === id); if (i >= 0) triggers.splice(i, 1); },
  };
}

scriptStateContract("memory script state", memoryScriptState, SINGLE);

test("the service stamps the campaign's game time: when a trigger was made, and when it went off", () => {
  let now = 30;
  const s = scriptStateService(memoryScriptState(), calendarService({ gameTime: () => now, setGameTime: () => {}, timers: () => [], saveTimers: () => {} }));
  const id = s.addTrigger(SINGLE, { prelude: [], condition: "x", action: "", watches: {}, levelId: null });
  assert.equal(s.triggers(SINGLE)[0].created, 30);
  now = 31;
  s.recordCheck(SINGLE, id, true, {}, false);
  assert.equal(s.triggers(SINGLE)[0].fired, null, "held, but didn't fire");
  s.recordCheck(SINGLE, id, true, {}, true);
  assert.equal(s.triggers(SINGLE)[0].fired, 31);
});
