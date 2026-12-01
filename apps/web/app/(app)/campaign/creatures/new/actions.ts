"use server";

import { redirect } from "next/navigation";
import { requireGm } from "@/lib/auth";
import { saveCreatureKind } from "@/lib/db/catalog";
import { parseCreatureKindForm } from "@/lib/creatureKindForm";

/** Creates the creature when id is null, otherwise updates it. */
export async function submitCreature(id: number | null, formData: FormData) {
  await requireGm();
  saveCreatureKind(id, await parseCreatureKindForm(formData));
  redirect("/campaign/creatures");
}
