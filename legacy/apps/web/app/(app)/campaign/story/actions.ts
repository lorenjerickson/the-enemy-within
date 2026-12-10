"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireGm } from "@/lib/auth";
import { checkScript } from "@/lib/script";
import { checkGameState, fireTriggers, runAttached, runSteps } from "@/lib/game";
import { campaignScope, currentScope, services } from "@/lib/services";
import { DiscoveryKind, ObjectiveStatus, type CharacterId, type DiscoveryId, type FoundWith, type ItemId, type LocationId, type ObjectiveId } from "@tew/domain";
import type { Link } from "@tew/services/story";

const RELATIONS: Link["relation"][] = ["contradicts", "reinforces"];

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const id = <T extends number>(f: FormData, k: string) => (Number(f.get(k)) || null) as T | null;
const days = (f: FormData, k: string) => (text(f, k) === "" ? null : Math.max(0, Number(text(f, k)) || 0));

export async function submitDiscovery(discoveryIdIn: number | null, formData: FormData) {
  await requireGm();
  const scope = campaignScope(), discoveryId = discoveryIdIn as DiscoveryId | null;
  const kind = DiscoveryKind.safeParse(text(formData, "kind"));
  if (!kind.success) throw new Error("Invalid discovery kind");
  // Owner is "location:3", "character:2", "item:5" or empty.
  const [ownerType, ownerNumber] = text(formData, "owner").split(":"), ownerId = Number(ownerNumber) || 0;
  const foundWith: FoundWith | null = !ownerId ? null
    : ownerType === "location" ? { kind: "location", id: ownerId as LocationId }
    : ownerType === "character" ? { kind: "character", id: ownerId as CharacterId }
    : ownerType === "item" ? { kind: "item", id: ownerId as ItemId }
    : null;
  const dc = text(formData, "reveal_dc");
  const onFound = text(formData, "on_found");
  const scriptError = checkScript(onFound);
  if (scriptError) throw new Error(`When found script: ${scriptError}`);
  const wasFound = discoveryId !== null && !!services.story.discovery(scope, discoveryId)?.found;
  // Party members ticked under "Revealed to" who don't have it yet.
  const had = new Set<number>(discoveryId === null ? [] : services.story.revealedTo(currentScope() /* TRANSITIONAL: the story page runs Run 1 (P5b-7d-6) */, discoveryId));
  const revealTo = formData.getAll("reveal_to").map(Number).filter((c) => c && !had.has(c)) as CharacterId[];
  const saved = services.story.saveDiscovery(scope, discoveryId, {
    title: text(formData, "title") || "Untitled discovery",
    text: text(formData, "text"),
    kind: kind.data,
    foundWith,
    objectiveId: id<ObjectiveId>(formData, "objective_id"),
    found: wasFound, // newly found is applied below, so the "when found" script runs
    reveal: text(formData, "reveal"),
    revealSkill: text(formData, "reveal_skill") || null,
    revealDc: dc === "" ? null : Math.round(Number(dc)) || null,
    onFound,
  });
  // Links: a "link:<otherId>" field per other discovery, set to a relation or empty.
  const links = [...formData.entries()].flatMap(([k, v]) =>
    k.startsWith("link:") && RELATIONS.includes(String(v) as Link["relation"]) ? [{ otherId: Number(k.slice(5)) as DiscoveryId, relation: String(v) as Link["relation"] }] : []
  );
  services.story.setLinks(scope, saved, links);
  if (revealTo.length) {
    const whenFound = services.story.reveal(currentScope(), saved, revealTo); // TRANSITIONAL: the story page runs Run 1 (P5b-7d-6) // the first time, also makes an objective it assigns known
    const r = whenFound && runAttached(whenFound);
    if (r && !r.ok) throw new Error(`Saved and revealed, but its "when found" script failed: ${r.error}`);
  }
  revalidatePath("/campaign/story");
  redirect("/campaign/story?tab=discoveries");
}

export async function removeDiscovery(discoveryId: number) {
  await requireGm();
  services.story.deleteDiscovery(campaignScope(), discoveryId as DiscoveryId);
  redirect("/campaign/story?tab=discoveries");
}

export async function submitObjective(objectiveId: number | null, formData: FormData) {
  await requireGm();
  const LABELS: Record<string, string> = {
    reward_script: "Reward script", penalty_script: "Penalty script", success_check: "Success condition", failure_check: "Failure condition",
  };
  for (const [k, label] of Object.entries(LABELS)) {
    const error = checkScript(text(formData, k));
    if (error) throw new Error(`${label}: ${error}`);
  }
  const scope = campaignScope();
  services.story.saveObjective(scope, objectiveId as ObjectiveId | null, {
    characterIds: formData.getAll("characters").map(Number).filter(Boolean) as CharacterId[],
    title: text(formData, "title") || "Untitled objective",
    description: text(formData, "description"),
    success: text(formData, "success"),
    successWithinDays: days(formData, "success_within_days"),
    successCheck: text(formData, "success_check"),
    failure: text(formData, "failure"),
    failureCheck: text(formData, "failure_check"),
    reward: text(formData, "reward"),
    rewardDiscoveryId: id<DiscoveryId>(formData, "reward_discovery_id"),
    rewardScript: text(formData, "reward_script"),
    penalty: text(formData, "penalty"),
    penaltyAfterDays: days(formData, "penalty_after_days"),
    penaltyScript: text(formData, "penalty_script"),
    revealed: formData.get("revealed") === "on",
    detailsRevealed: formData.get("details_revealed") === "on",
  });
  services.story.syncObjectiveJournals(currentScope()); // revealed: written into the journals of those it's for (TRANSITIONAL: Run 1's, P5b-7d-6)
  revalidatePath("/campaign/story");
  redirect("/campaign/story?tab=objectives");
}

export async function removeObjective(objectiveId: number) {
  await requireGm();
  services.story.deleteObjective(campaignScope(), objectiveId as ObjectiveId);
  redirect("/campaign/story?tab=objectives");
}

/** Evaluates an objective's success and failure checks against the game state (nothing is changed). */
export async function checkObjective(objectiveId: number): Promise<string> {
  await requireGm();
  const o = services.story.objective(campaignScope(), objectiveId as ObjectiveId);
  if (!o) throw new Error("Unknown objective");
  const describe = (label: string, source: string) => {
    if (!source.trim()) return `${label}: no condition.`;
    const r = checkGameState(source);
    return r.ok ? `${label}: ${r.value ? "met" : "not met"} (${JSON.stringify(r.value)}).` : `${label}: ${r.error}`;
  };
  return `${describe("Success", o.successCheck)} ${describe("Failure", o.failureCheck)}`;
}

/**
 * The GM settles an objective. Succeeding runs the reward script and the party finds the reward discovery;
 * failing runs the penalty script. Returns what happened, for the GM.
 */
export async function settleObjective(objectiveId: number, status: ObjectiveStatus): Promise<string> {
  await requireGm();
  if (!ObjectiveStatus.safeParse(status).success) throw new Error("Invalid status");
  const scope = campaignScope(), o = services.story.objective(scope, objectiveId as ObjectiveId);
  if (!o) throw new Error("Unknown objective");
  if (o.status === status) return `Already ${status}.`;
  const notes: string[] = [`Marked ${status}.`, ...runSteps(services.story.settle(currentScope(), o.id, status)) /* TRANSITIONAL: Run 1's, P5b-7d-6 */];
  fireTriggers(); // e.g. ON game.objectives['x'].status = 'failed' DO …
  revalidatePath(`/campaign/story/objectives/${objectiveId}`);
  revalidatePath("/campaign/story");
  return notes.join(" ");
}
