import { test } from "node:test";
import assert from "node:assert/strict";
import type { ScriptStateRepository } from "../scriptState.ts";
import type { CampaignScope } from "../scope.ts";

/** What every ScriptStateRepository must do. Each test uses triggers of its own (found by id) and sets the variables it reads. */
export function scriptStateContract(name: string, repo: () => ScriptStateRepository, scope: CampaignScope): void {
  test(`${name}: variables are replaced as a whole; numbers, text and flags come back as saved; null removes one`, () => {
    const r = repo();
    r.saveVars(scope, { gold: 10, door: "open", met: true, gone: null });
    assert.deepEqual(r.vars(scope), { gold: 10, door: "open", met: true });
    r.saveVars(scope, { gold: 12 });
    assert.deepEqual(r.vars(scope), { gold: 12 });
    r.saveVars(scope, {});
  });

  test(`${name}: a trigger waits as left, not held, never fired; listed oldest first`, () => {
    const r = repo();
    const a = r.addTrigger(scope, { prelude: ["WITH game.vars.gold AS G"], condition: "G > 10", action: "game.log('rich')", watches: { G: 3 }, levelId: null, created: 5 });
    const b = r.addTrigger(scope, { prelude: [], condition: "true", action: "", watches: {}, levelId: null, created: 6 });
    const t = r.triggers(scope).find((x) => x.id === a)!;
    assert.deepEqual(t, {
      id: a, campaignId: scope.campaignId, prelude: ["WITH game.vars.gold AS G"], condition: "G > 10", action: "game.log('rich')",
      watches: { G: 3 }, levelId: null, created: 5, heldAtLastCheck: false, fired: null, error: null,
    });
    const ids = r.triggers(scope).map((x) => x.id);
    assert.ok(ids.indexOf(a) < ids.indexOf(b));
  });

  test(`${name}: a check records whether it held and what it saw; firing keeps when it last went off`, () => {
    const r = repo();
    const id = r.addTrigger(scope, { prelude: [], condition: "x", action: "", watches: {}, levelId: null, created: 0 });
    r.recordCheck(scope, id, true, { x: 1 }, 7);
    r.recordCheck(scope, id, false, { x: 0 }, null);
    const t = r.triggers(scope).find((x) => x.id === id)!;
    assert.deepEqual([t.heldAtLastCheck, t.watches, t.fired], [false, { x: 0 }, 7]);
  });

  test(`${name}: a failed trigger stops watching but is kept with why; deleting removes it`, () => {
    const r = repo();
    const id = r.addTrigger(scope, { prelude: [], condition: "boom(", action: "", watches: {}, levelId: null, created: 0 });
    assert.ok(r.activeTriggers(scope).some((x) => x.id === id));
    r.failTrigger(scope, id, "Unexpected end of input");
    assert.ok(!r.activeTriggers(scope).some((x) => x.id === id));
    assert.equal(r.triggers(scope).find((x) => x.id === id)?.error, "Unexpected end of input");
    r.deleteTrigger(scope, id);
    assert.ok(!r.triggers(scope).some((x) => x.id === id));
  });
}
