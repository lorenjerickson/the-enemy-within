"use server";

import { has } from "@tew/services/access";

import { revalidatePath } from "next/cache";
import { loggedInUser, requireUser } from "@/lib/auth";
import { listPlayerCharacters } from "@/lib/characters";
import { changeInventory, inEncounter, type InventoryOp } from "@/lib/inventory";
import { currentScope, services } from "@/lib/services";
import { playChanged } from "@/lib/playChanged";

/**
 * Changes what a character carries (stow, equip, move between containers). A player may change their own character's,
 * outside encounters (in one, swapping gear is the Refit action); the GM may change anyone's, any time, and also add
 * items from the catalogue or take them out.
 */
export async function changeCarried(characterId: number, op: InventoryOp): Promise<{ error?: string }> {
  const user = await requireUser();
  const gm = has(await loggedInUser(), "gm");
  const id = Number(characterId);
  if (!gm) {
    if (!listPlayerCharacters(user.id).some((c) => c.id === id)) return { error: "That isn't your character" };
    if (op.op === "add" || op.op === "remove") return { error: "Only the GM can do that" };
    if (inEncounter(id)) return { error: "In an encounter, swap gear with Refit (a bonus action)" };
  }
  const error = changeInventory(id, op);
  playChanged();
  revalidatePath(`/campaign/characters/${id}`);
  return error ? { error } : {};
}

/** The item catalogue, for the GM adding something to a character's container. */
export async function catalogue(): Promise<{ id: number; name: string }[]> {
  if (!has(await loggedInUser(), "gm")) return [];
  return services.items.items(currentScope()).map((i) => ({ id: i.id, name: i.name }));
}
