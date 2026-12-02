"use server";

import { redirect } from "next/navigation";
import { requireGm } from "@/lib/auth";
import { parseCreatureKindForm } from "@/lib/creatureKindForm";
import { currentScope, services } from "@/lib/services";
import type { CreatureKindId } from "@tew/domain";
import type { CreatureKindFields } from "@tew/services/catalog";

/** Creates the creature when id is null, otherwise updates it. */
export async function submitCreature(id: number | null, formData: FormData) {
  await requireGm();
  services.creatureKinds.save(currentScope(), id as CreatureKindId | null, (await parseCreatureKindForm(formData)) as CreatureKindFields); // the form's ids, as the domain's
  redirect("/campaign/creatures");
}
