"use server";

import { redirect } from "next/navigation";
import { requireGm } from "@/lib/auth";
import { services } from "@/lib/services";

/** A GM starts a world (P5b-4a): theirs, alone (no campaign), then goes into it. */
export async function newWorld(formData: FormData) {
  const user = await requireGm();
  const id = services.worlds.createWorld(user, { name: String(formData.get("name") ?? ""), description: String(formData.get("description") ?? "") });
  redirect(`/world/${id}`);
}
