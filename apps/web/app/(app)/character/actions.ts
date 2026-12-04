"use server";

import { has } from "@tew/services/access";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getCharacterPlayer, setCharacterPlayer, setInParty } from "@/lib/characters";
import { saveCharacter, setCharacterRank } from "@/lib/characters";
import { parseCreatureForm } from "@/lib/creatureForm";
import { chosenRank, professionOptions } from "../campaign/characters/formOptions";
import { findHuman } from "./human";
import { currentScope, services } from "@/lib/services";
import { playChanged } from "@/lib/playChanged";

/** A player's own notes on a journal entry (the GM may edit them too). */
export async function saveNotes(entryId: number, notes: string) {
  const user = await requireUser();
  const entry = services.story.journalEntry(currentScope(), Number(entryId));
  if (!entry) throw new Error("Unknown journal entry");
  if (!has(user, "gm") && getCharacterPlayer(entry.characterId) !== user.id) throw new Error("Not your journal");
  services.story.saveNotes(currentScope(), entry.id, String(notes).slice(0, 20000));
  revalidatePath(`/campaign/characters/${entry.characterId}`);
  playChanged();
}

/** A player creates their own character, from the Human creature; it joins the party and they play it. */
export async function createPlayerCharacter(formData: FormData) {
  const user = await requireUser();
  if (!has(user, "player")) throw new Error("Only players create their own characters");
  const human = findHuman();
  if (!human) throw new Error("There's no Human in the bestiary to base a character on yet");
  const saved = saveCharacter(null, human.id, await parseCreatureForm(formData));
  // A player starts at a profession's starting rank.
  const rank = chosenRank(formData);
  if (rank !== null && !professionOptions().some((g) => g.ranks[0]?.id === rank)) throw new Error("Pick a profession's starting rank");
  setCharacterRank(saved, rank);
  setInParty(saved, true);
  setCharacterPlayer(saved, user.id);
  services.story.syncObjectiveJournals(currentScope()); // the party's known objectives go into the new character's journal
  redirect("/lobby");
}
