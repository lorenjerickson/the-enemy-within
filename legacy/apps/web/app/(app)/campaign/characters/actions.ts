"use server";

import type { RunScope } from "@tew/services/scope";
import { checkRunScope } from "@/lib/runScope";
import { dropOwn, type OwnField } from "@/lib/db/runCharacters";

import { actionBase, revalidateRun } from "@/lib/where";
import { characterHealth, parseHealthForm, saveCharacterHealth } from "@/lib/health";

import { redirect } from "next/navigation";
import { requireGm } from "@/lib/auth";
import { addToContainer, takeFromStack } from "@/lib/characters";
import { getCharacter, saveCharacter, setCharacterRank } from "@/lib/characters";
import { afterUnequipping, tokensOfCharacter } from "@/lib/unequipping";
import { deleteCharacter } from "@/lib/db/tokens";
import { setCharacterPlayer, setInParty } from "@/lib/characters";
import { parseCreatureForm } from "@/lib/creatureForm";
import { chosenRank } from "./formOptions";
import { currentScope, services } from "@/lib/services";
import { playChanged } from "@/lib/playChanged";

/** Creates the character from creatureId's template when id is null, otherwise updates it. */
export async function submitCharacter(id: number | null, creatureId: number | null, formData: FormData) {
  await requireGm();
  const chosen = chosenRank(formData);
  const was = id !== null ? getCharacter(id)?.equipment ?? {} : {}, form = await parseCreatureForm(formData);
  const saved = saveCharacter(id, creatureId, form);
  afterUnequipping(tokensOfCharacter(saved), was, form.equipment ?? {}); // what the GM took off: its "runs" effects stay on (E6-5)
  setCharacterRank(saved, chosen);
  setInParty(saved, formData.get("in_party") === "on");
  const player = Number(formData.get("player_id")) || null;
  setCharacterPlayer(saved, player && services.users.players().some((p) => p.id === player) ? player : null);
  services.story.syncObjectiveJournals(currentScope()); // a new party member learns the whole party's known objectives
  redirect(`${await actionBase()}/characters`);
}

/** Deletes a character (after the GM confirms on its page) and goes back to the list. */
export async function removeCharacter(id: number) {
  await requireGm();
  deleteCharacter(Number(id));
  revalidateRun();
  redirect(`${await actionBase()}/characters`);
}

/** The GM sets a character's current / maximum / temporary health, or (restore) puts current back to maximum. */
export async function setCharacterHealth(id: number, form: FormData) {
  await requireGm();
  const h = characterHealth(id);
  if (!h) return;
  saveCharacterHealth(id, parseHealthForm(form, h));
  revalidateRun();
  playChanged();
}

/** Puts items from the catalogue into one of the character's containers (what doesn't fit is left out). */
export async function addContainerItem(characterId: number, containerId: number, form: FormData) {
  await requireGm();
  const qty = Math.max(1, Math.floor(Number(form.get("qty")) || 1));
  addToContainer(Number(characterId), Number(containerId), Number(form.get("item")), qty);
  revalidateRun();
}

/** Takes one off a stack in a container. */
export async function removeContainerStack(characterId: number, stackId: number) {
  await requireGm();
  takeFromStack(Number(stackId));
  revalidateRun();
}

/** A run's copy of one of the campaign's characters: one field back to the campaign's value (P5b-7d-2b-3). */
export async function restoreCampaignValue(bound: RunScope, id: number, field: string) {
  await requireGm();
  const scope = await checkRunScope(bound);
  dropOwn(scope.runId, Number(id), field as OwnField);
  revalidateRun();
}
