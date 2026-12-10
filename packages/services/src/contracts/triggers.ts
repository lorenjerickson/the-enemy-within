import { test } from "node:test";
import assert from "node:assert/strict";
import type { LevelId } from "@wanderlust/domain";
import type { TriggerRepository, TriggerSettings } from "../triggers.ts";
import type { CampaignScope } from "../scope.ts";

const WIRE = { shape: "line", x1: 0, y1: -1, x2: 0, y2: 1 } as const;
const SETTINGS: TriggerSettings = {
  name: "Alarm wire", firesWhen: ["enter", "end"], who: "party", often: "each", outcomes: [{ kind: "stop" }, { kind: "hazard", hazard: 3, to: "activate" }],
  interact: true, visibility: "hidden", findDc: 16,
};

/** What every TriggerRepository must do, whatever stores it. `level` gives a fresh level of its own for each test. */
export function triggersContract(name: string, repo: () => TriggerRepository, scope: CampaignScope, level: () => LevelId): void {
  test(`${name}: a placed trigger comes back with its defaults, then as saved`, () => {
    const r = repo(), at = level();
    const id = r.addTrigger(scope, at, WIRE, "Trigger");
    const t = r.trigger(scope, id)!;
    assert.deepEqual([t.levelId, t.name, t.area, t.firesWhen, t.who, t.often, t.outcomes, t.firedFor, t.interact, t.visibility, t.found], [at, "Trigger", WIRE, ["enter"], "", "once", [], [], false, "gm", false]);
    r.saveTrigger(scope, id, SETTINGS);
    const s = r.triggers(scope, at)[0];
    assert.deepEqual([s.id, s.name, s.firesWhen, s.who, s.often, s.outcomes, s.interact, s.visibility, s.findDc], [id, ...Object.values(SETTINGS)]);
  });

  test(`${name}: whom it fired for and whether it's found are kept; triggers go`, () => {
    const r = repo(), at = level();
    const id = r.addTrigger(scope, at, WIRE, "Plate");
    r.saveFiredFor(scope, id, [4, 9]);
    r.setFound(scope, id, true);
    assert.deepEqual(((t) => [t?.firedFor, t?.found])(r.trigger(scope, id)), [[4, 9], true]);
    r.removeTrigger(scope, id);
    assert.equal(r.trigger(scope, id), undefined);
    assert.deepEqual(r.triggers(scope, at), []);
  });
}
