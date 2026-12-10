"use server";

import { RUN_ONE, revalidateRun } from "@/lib/where";
import { has } from "@tew/services/access";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import type { CreatureId, UserId } from "@tew/domain";
import { getCharacterPlayer } from "@/lib/characters";
import { joinRun, playerCharacterFromSheet } from "@/lib/db/playerCharacters";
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
  revalidateRun();
  playChanged();
}

/** A player creates their own character, from the Human creature; it joins the party and they play it. */
export async function createPlayerCharacter(formData: FormData) {
  const user = await requireUser();
  if (!has(user, "player")) throw new Error("Only players create their own characters");
  const human = findHuman();
  if (!human) throw new Error("There's no Human in the bestiary to base a character on yet");
  const sheet = await parseCreatureForm(formData);
  // A player starts at a profession's starting rank.
  const rank = chosenRank(formData);
  if (rank !== null && !professionOptions().some((g) => g.ranks[0]?.id === rank)) throw new Error("Pick a profession's starting rank");
  // Theirs (P5b-7d-2b-2), and into Run 1, in the party, played by them: the run it joins comes with starting a run (P5b-7e).
  joinRun(currentScope(), playerCharacterFromSheet(currentScope(), user.id as UserId, human.id as CreatureId, sheet, rank));
  services.story.syncObjectiveJournals(currentScope()); // the party's known objectives go into the new character's journal
  redirect(`${RUN_ONE}/lobby`);
}
