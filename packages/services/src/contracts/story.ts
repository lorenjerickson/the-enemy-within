import { test } from "node:test";
import assert from "node:assert/strict";
import type { CharacterId } from "@wanderlust/domain";
import type { DiscoveryFields, ObjectiveFields, StoryRepository } from "../story.ts";
import type { CampaignScope } from "../scope.ts";

/**
 * What every StoryRepository must do. Give it a repository and two characters who exist (an objective can be for them);
 * each test writes discoveries and objectives of its own and finds them by id, so they don't depend on each other's.
 */
export function storyContract(name: string, repo: () => StoryRepository, scope: CampaignScope, characters: () => [CharacterId, CharacterId]): void {
  const discovery = (title: string, more: Partial<DiscoveryFields> = {}): DiscoveryFields => ({
    title, text: `${title}, in full.`, kind: "truth", foundWith: null, objectiveId: null, found: false,
    reveal: "searching the desk", revealSkill: "investigation", revealDc: 12, onFound: "", ...more,
  });
  const objective = (title: string, more: Partial<ObjectiveFields> = {}): ObjectiveFields => ({
    characterIds: [], title, description: `Do ${title}.`, success: "It's done", successWithinDays: 3, successCheck: "", failure: "",
    failureCheck: "", reward: "Gold", rewardDiscoveryId: null, rewardScript: "", penalty: "", penaltyAfterDays: null, penaltyScript: "",
    revealed: false, detailsRevealed: false, ...more,
  });

  test(`${name}: a discovery is saved, read back as written, updated, found, and deleted`, () => {
    const r = repo();
    const id = r.saveDiscovery(scope, null, discovery("The ledger"));
    const d = r.discovery(scope, id)!;
    assert.deepEqual({ ...d, storyId: undefined }, { ...discovery("The ledger"), id, storyId: undefined });
    r.saveDiscovery(scope, id, discovery("The ledger", { kind: "rumor", text: "Torn pages." }));
    assert.deepEqual([r.discovery(scope, id)?.kind, r.discovery(scope, id)?.text], ["rumor", "Torn pages."]);
    r.setFound(scope, id, true);
    assert.equal(r.discovery(scope, id)?.found, true);
    assert.ok(r.discoveries(scope).some((x) => x.id === id));
    r.deleteDiscovery(scope, id);
    assert.equal(r.discovery(scope, id), undefined);
  });

  test(`${name}: discoveries and objectives are listed by title`, () => {
    const r = repo();
    const z = r.saveDiscovery(scope, null, discovery("Zz last")), a = r.saveDiscovery(scope, null, discovery("Aa first"));
    const ids = r.discoveries(scope).map((x) => x.id);
    assert.ok(ids.indexOf(a) < ids.indexOf(z));
    const oz = r.saveObjective(scope, null, objective("Zz last")), oa = r.saveObjective(scope, null, objective("Aa first"));
    const oids = r.objectives(scope).map((x) => x.id);
    assert.ok(oids.indexOf(oa) < oids.indexOf(oz));
  });

  test(`${name}: links are seen from both discoveries; replacing them replaces both sides; deleting one removes its links`, () => {
    const r = repo();
    const a = r.saveDiscovery(scope, null, discovery("Alibi")), b = r.saveDiscovery(scope, null, discovery("Witness")), c = r.saveDiscovery(scope, null, discovery("Footprints"));
    r.setLinks(scope, b, [{ otherId: a, relation: "contradicts" }, { otherId: c, relation: "reinforces" }, { otherId: b, relation: "reinforces" }]);
    assert.deepEqual(r.links(scope, a), [{ otherId: b, relation: "contradicts" }]);
    assert.deepEqual([...r.links(scope, b)].sort((x, y) => x.otherId - y.otherId), [{ otherId: a, relation: "contradicts" }, { otherId: c, relation: "reinforces" }].sort((x, y) => x.otherId - y.otherId));
    r.setLinks(scope, a, []);
    assert.deepEqual(r.links(scope, b), [{ otherId: c, relation: "reinforces" }]);
    r.deleteDiscovery(scope, c);
    assert.deepEqual(r.links(scope, b), []);
  });

  test(`${name}: an objective is saved with whom it's for, starts open, and its status and being known change on their own`, () => {
    const r = repo(), [ada, bo] = characters();
    const reward = r.saveDiscovery(scope, null, discovery("The reward"));
    const id = r.saveObjective(scope, null, objective("Find the heir", { characterIds: [ada, bo], rewardDiscoveryId: reward, rewardScript: "game.vars.heir = 1" }));
    const o = r.objective(scope, id)!;
    assert.deepEqual({ ...o, storyId: undefined, characterIds: [...o.characterIds].sort() }, { ...objective("Find the heir", { characterIds: [ada, bo].sort(), rewardDiscoveryId: reward, rewardScript: "game.vars.heir = 1" }), id, status: "open", storyId: undefined });
    r.saveObjective(scope, id, objective("Find the heir", { characterIds: [bo] }));
    assert.deepEqual(r.objective(scope, id)?.characterIds, [bo]);
    r.setObjectiveStatus(scope, id, "succeeded");
    r.setObjectiveRevealed(scope, id, true);
    assert.deepEqual([r.objective(scope, id)?.status, r.objective(scope, id)?.revealed], ["succeeded", true]);
    r.saveObjective(scope, id, objective("Find the heir, again"));
    assert.equal(r.objective(scope, id)?.status, "succeeded", "saving leaves its status alone");
  });

  test(`${name}: deleting removes what points at it: a reward discovery from its objective, an objective from its discovery`, () => {
    const r = repo();
    const reward = r.saveDiscovery(scope, null, discovery("Hidden map"));
    const o = r.saveObjective(scope, null, objective("Rescue", { rewardDiscoveryId: reward }));
    const clue = r.saveDiscovery(scope, null, discovery("A plea", { objectiveId: o }));
    r.deleteDiscovery(scope, reward);
    assert.equal(r.objective(scope, o)?.rewardDiscoveryId, null);
    r.deleteObjective(scope, o);
    assert.equal(r.objective(scope, o), undefined);
    assert.equal(r.discovery(scope, clue)?.objectiveId, null);
  });
}
