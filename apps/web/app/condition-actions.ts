"use server";
import type { ConditionDraft, TryCondition } from "@wanderlust/contracts";
import { api } from "../lib/api";
import { revalidatePath } from "next/cache";

export async function saveCondition(system: string, condition: ConditionDraft, revision: number, id?: string) {
  const r = await (await api()).designer.saveCondition(system, condition, revision, id);
  if (!r.ok) return { error: r.error.message };
  revalidatePath(`/systems/${system}`, "layout");
  return { revision: r.value.revision };
}
export async function removeCondition(system: string, id: string, revision: number) {
  const r = await (await api()).designer.removeCondition(system, id, revision);
  if (!r.ok) return { error: r.error.message };
  revalidatePath(`/systems/${system}`, "layout");
  return { revision: r.value.revision };
}
export async function tryCondition(system: string, body: TryCondition) {
  const r = await (await api()).designer.tryCondition(system, body);
  return r.ok ? { result: r.value } : { error: r.error.message };
}
