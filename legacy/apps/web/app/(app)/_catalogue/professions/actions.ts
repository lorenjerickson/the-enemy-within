"use server";

import { actionBase, actionScope, revalidateWorld } from "@/lib/where";
import { redirect } from "next/navigation";
import { requireGm } from "@/lib/auth";
import { isModifierFormula } from "@/lib/itemTypes";
import { isModifierTarget } from "@/lib/modifiers";
import { services } from "@/lib/services";
import type { ItemId, ProfessionId, RankId } from "@tew/domain";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const rankPage = async (id: number) => `${await actionBase()}/professions/ranks/${id}`;

/** A profession (Law Enforcement): its name and description; a new one gets its starting rank, if named. */
export async function submitProfession(id: number | null, formData: FormData) {
  await requireGm();
  const saved = services.professions.saveProfession(await actionScope(), id as ProfessionId | null, { name: text(formData, "name"), description: text(formData, "description") });
  const first = text(formData, "first_rank");
  if (id === null && first) services.professions.saveRank(await actionScope(), null, { name: first, description: "", professionId: saved });
  redirect(`${await actionBase()}/professions/${saved}`);
}

/** A new starting rank for a profession (one no other rank advances to). */
export async function addStartingRank(professionId: number, formData: FormData) {
  await requireGm();
  const name = text(formData, "name");
  if (name && !services.professions.ranks(await actionScope(), professionId as ProfessionId).some((r) => r.name.toLowerCase() === name.toLowerCase())) services.professions.saveRank(await actionScope(), null, { name, description: "", professionId: professionId as ProfessionId }); // not twice
  revalidateWorld();
}

/** A rank's name and description. */
export async function submitRank(id: number, formData: FormData) {
  await requireGm();
  const rank = services.professions.rank(await actionScope(), id as RankId);
  if (!rank) throw new Error("Unknown rank");
  services.professions.saveRank(await actionScope(), id as RankId | null, { name: text(formData, "name"), description: text(formData, "description"), professionId: rank.professionId });
  redirect(await rankPage(id));
}

/** Links another rank of the same profession, or creates a new one by name, as a next rank after fromId. */
export async function addAdvancement(fromId: number, formData: FormData) {
  await requireGm();
  const from = services.professions.rank(await actionScope(), fromId as RankId);
  if (!from) throw new Error("Unknown rank");
  const newName = text(formData, "new_name");
  // A name the profession already has links that rank (no duplicates from adding it twice).
  const same = newName && from.professionId !== null ? services.professions.ranks(await actionScope(), from.professionId as ProfessionId).find((r) => r.name.toLowerCase() === newName.toLowerCase()) : undefined;
  const toId = same ? same.id : newName ? services.professions.saveRank(await actionScope(), null, { name: newName, description: "", professionId: from.professionId }) : Number(formData.get("to_id"));
  const to = toId ? services.professions.rank(await actionScope(), toId as RankId) : undefined;
  if (to && to.professionId === from.professionId && !services.professions.rankChain(await actionScope(), fromId as RankId).includes(to.id)) services.professions.link(await actionScope(), fromId as RankId, to.id as RankId); // within its profession, and no loops
  revalidateWorld();
}

/** Unlinks a next rank that's also reached from another rank (an only route stays: move or remove the rank instead). */
export async function removeAdvancement(fromId: number, toId: number) {
  await requireGm();
  if (services.professions.previousRanks(await actionScope(), toId as RankId).length < 2) throw new Error("That's the only way to reach it: move or remove the rank on its own page");
  services.professions.unlink(await actionScope(), fromId as RankId, toId as RankId);
  revalidateWorld();
}

export async function addModifier(professionId: number, formData: FormData) {
  await requireGm();
  const target = text(formData, "target");
  let value = text(formData, "value").toLowerCase().replace(/\s/g, "");
  if (!isModifierTarget(target)) throw new Error("Invalid modifier target");
  if (!isModifierFormula(value)) throw new Error("Invalid modifier value");
  if (/^\d/.test(value)) value = `+${value}`; // store increments with an explicit sign
  services.professions.addModifier(await actionScope(), professionId as RankId, { target, value });
  revalidateWorld();
}

export async function deleteModifier(professionId: number, modifierId: number) {
  await requireGm();
  services.professions.removeModifier(await actionScope(), modifierId);
  revalidateWorld();
}

export async function addGrantedItem(professionId: number, formData: FormData) {
  await requireGm();
  const itemId = Number(formData.get("item_id"));
  if (itemId) services.professions.grantItem(await actionScope(), professionId as RankId, itemId as ItemId);
  revalidateWorld();
}

export async function removeGrantedItem(professionId: number, itemId: number) {
  await requireGm();
  services.professions.revokeItem(await actionScope(), professionId as RankId, itemId as ItemId);
  revalidateWorld();
}

/** Moves a rank: after another rank ("r:ID") or as a starting rank of a profession ("start:ID"). */
export async function moveRankTo(rankId: number, formData: FormData) {
  await requireGm();
  const rank = services.professions.rank(await actionScope(), rankId as RankId);
  if (!rank) throw new Error("Unknown rank");
  const [kind, raw] = String(formData.get("to") ?? "").split(":"), id = Number(raw);
  if (kind === "start") services.professions.moveRank(await actionScope(), rankId as RankId, null, id as ProfessionId);
  else {
    const parent = services.professions.rank(await actionScope(), id as RankId);
    if (!parent?.professionId) throw new Error("Unknown rank");
    services.professions.moveRank(await actionScope(), rankId as RankId, parent.id as RankId | null, parent.professionId as ProfessionId);
  }
  revalidateWorld();
  redirect(await rankPage(rankId));
}

/** Removes a rank, then goes to the rank before it (or its profession). */
export async function removeRank(rankId: number) {
  await requireGm();
  const rank = services.professions.rank(await actionScope(), rankId as RankId);
  if (!rank) throw new Error("Unknown rank");
  const chain = services.professions.rankChain(await actionScope(), rankId as RankId), parent = chain.length > 1 ? chain[chain.length - 2] : null;
  services.professions.deleteRank(await actionScope(), rankId as RankId);
  revalidateWorld();
  redirect(parent !== null ? await rankPage(parent) : `${await actionBase()}/professions/${rank.professionId}`);
}

/** Removes a profession with no ranks. */
export async function removeProfession(professionId: number) {
  await requireGm();
  services.professions.deleteProfession(await actionScope(), professionId as ProfessionId);
  revalidateWorld();
  redirect(`${await actionBase()}/professions`);
}
