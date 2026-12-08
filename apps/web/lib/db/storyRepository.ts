import type { CharacterId, Discovery, DiscoveryId, FoundWith, ItemId, LocationId, Objective, ObjectiveId, StoryId } from "@tew/domain";
import type { DiscoveryFields, ObjectiveFields, StoryRepository } from "@tew/services/story";
import { assertSingle } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { pinOf } from "@/lib/db/versions";
import { runOneUntilConverted } from "@/lib/db/runState";
import type { RunScope } from "@tew/services/scope";
import {
  deleteDiscovery, deleteObjective, getDiscovery, getObjective, listDiscoveries, listLinks, listObjectiveCharacters, listObjectives,
  saveDiscovery, saveObjective, setLinks, setObjectiveCharacters, setObjectiveRevealed, setObjectiveStatus, setRunFound, setRunObjectiveRevealed,
  type Discovery as DiscoveryRow, type Objective as ObjectiveRow,
} from "@/lib/story";

/**
 * The story in SQLite: a campaign's (story 1 for now). The Campaign's story page reads it as it is now, play at the run's
 * pinned campaign version (lib/db/versions.ts), both with Run 1's found, status and revealed over it (lib/db/runState.ts).
 */
const STORY = 1 as StoryId;

const foundWith = (r: DiscoveryRow): FoundWith | null =>
  r.found_with_location_id !== null ? { kind: "location", id: r.found_with_location_id as LocationId }
  : r.found_with_character_id !== null ? { kind: "character", id: r.found_with_character_id as CharacterId }
  : r.found_with_item_id !== null ? { kind: "item", id: r.found_with_item_id as ItemId }
  : null;
const toDiscovery = (r: DiscoveryRow): Discovery => ({
  id: r.id as DiscoveryId, storyId: STORY, title: r.title, text: r.text, kind: r.kind, foundWith: foundWith(r),
  objectiveId: r.objective_id as ObjectiveId | null, found: r.found === 1, reveal: r.reveal, revealSkill: r.reveal_skill,
  revealDc: r.reveal_dc, onFound: r.on_found,
});
const discoveryRow = (d: DiscoveryFields): Omit<DiscoveryRow, "id" | "owner_name"> => ({
  title: d.title, text: d.text, kind: d.kind,
  found_with_location_id: d.foundWith?.kind === "location" ? d.foundWith.id : null,
  found_with_character_id: d.foundWith?.kind === "character" ? d.foundWith.id : null,
  found_with_item_id: d.foundWith?.kind === "item" ? d.foundWith.id : null,
  objective_id: d.objectiveId, found: d.found ? 1 : 0, reveal: d.reveal, reveal_skill: d.revealSkill, reveal_dc: d.revealDc, on_found: d.onFound,
});
/** Whom it's for is a run's (P5b-7d-2a): play's run, or, from the story page (no run yet), Run 1's (TRANSITIONAL, P5b-7d-6). */
const runOf = (scope: { worldId: number; campaignId: number; runId?: number }): RunScope => (scope.runId !== undefined ? (scope as RunScope) : runOneUntilConverted());
const toObjective = (scope: { worldId: number; campaignId: number; runId?: number }, r: ObjectiveRow): Objective => ({
  id: r.id as ObjectiveId, storyId: STORY, characterIds: listObjectiveCharacters(runOf(scope), r.id) as CharacterId[], title: r.title,
  description: r.description, success: r.success, successWithinDays: r.success_within_days, successCheck: r.success_check,
  failure: r.failure, failureCheck: r.failure_check, reward: r.reward, rewardDiscoveryId: r.reward_discovery_id as DiscoveryId | null,
  rewardScript: r.reward_script, penalty: r.penalty, penaltyAfterDays: r.penalty_after_days, penaltyScript: r.penalty_script,
  status: r.status, revealed: r.revealed === 1, detailsRevealed: r.details_revealed === 1,
});
const objectiveRow = (o: ObjectiveFields): Omit<ObjectiveRow, "id" | "status"> => ({
  title: o.title, description: o.description, success: o.success, success_within_days: o.successWithinDays, success_check: o.successCheck,
  failure: o.failure, failure_check: o.failureCheck, reward: o.reward, reward_discovery_id: o.rewardDiscoveryId, reward_script: o.rewardScript,
  penalty: o.penalty, penalty_after_days: o.penaltyAfterDays, penalty_script: o.penaltyScript,
  revealed: o.revealed ? 1 : 0, details_revealed: o.detailsRevealed ? 1 : 0,
});

export const sqliteStory: StoryRepository = {
  discoveries(scope) { assertSingle(scope); return listDiscoveries(pinOf(scope)).map(toDiscovery); },
  discovery(scope, id) { assertSingle(scope); const r = getDiscovery(id, pinOf(scope)); return r && toDiscovery(r); },
  saveDiscovery(scope, id, d) {
    assertSingle(scope);
    const saved = saveDiscovery(id, discoveryRow(d), scope.campaignId) as DiscoveryId;
    setRunFound(saved, d.found); // the story page's found: the GM running Run 1
    return saved;
  },
  setFound(scope, id, found) { assertSingle(scope); setRunFound(id, found); },
  deleteDiscovery(scope, id) { assertSingle(scope); deleteDiscovery(id); },
  links(scope, id) { assertSingle(scope); return listLinks(id, pinOf(scope)).map((l) => ({ otherId: l.other_id as DiscoveryId, relation: l.relation })); },
  setLinks(scope, id, links) { assertSingle(scope); setLinks(id, links.map((l) => ({ other_id: l.otherId, relation: l.relation }))); },
  objectives(scope) { assertSingle(scope); return listObjectives(pinOf(scope)).map((r) => toObjective(scope, r)); },
  objective(scope, id) { assertSingle(scope); const r = getObjective(id, pinOf(scope)); return r && toObjective(scope, r); },
  saveObjective(scope, id, o) {
    assertSingle(scope);
    return db.transaction(() => {
      const saved = saveObjective(id, objectiveRow(o), scope.campaignId);
      setObjectiveCharacters(runOf(scope), saved, o.characterIds);
      setRunObjectiveRevealed(saved, o.revealed, o.detailsRevealed); // the story page's revealed: the GM running Run 1
      return saved as ObjectiveId;
    })();
  },
  setObjectiveStatus(scope, id, status) { assertSingle(scope); setObjectiveStatus(id, status); },
  setObjectiveRevealed(scope, id, revealed) { assertSingle(scope); setObjectiveRevealed(id, revealed); },
  deleteObjective(scope, id) { assertSingle(scope); deleteObjective(id); },
};
