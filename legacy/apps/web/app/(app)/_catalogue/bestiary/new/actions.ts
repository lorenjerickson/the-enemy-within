"use server";

import { actionBase, actionScope, revalidateWorld } from "@/lib/where";
import { redirect } from "next/navigation";
import { requireGm } from "@/lib/auth";
import { parseCreatureForm } from "@/lib/creatureForm";
import { services } from "@/lib/services";
import type { CreatureId } from "@tew/domain";
import type { CreatureFields } from "@tew/services/catalog";

/** Creates the creature when id is null, otherwise updates it. */
export async function submitCreature(id: number | null, formData: FormData) {
  await requireGm();
  services.creatures.save(await actionScope(), id as CreatureId | null, (await parseCreatureForm(formData)) as CreatureFields); // the form's ids, as the domain's
  redirect(`${await actionBase()}/bestiary`);
}
