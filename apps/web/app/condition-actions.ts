"use server";
import type { ConditionDraft, FilterDraft, FormulaDraft, TryCondition, TryFilter } from "@wanderlust/contracts";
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
export async function saveFilter(system: string, filter: FilterDraft, revision: number, id?: string) {
  const r = await (await api()).designer.saveFilter(system, filter, revision, id);
  if (!r.ok) return { error: r.error.message };
  revalidatePath(`/systems/${system}`, "layout");
  return { revision: r.value.revision };
}
export async function removeFilter(system: string, id: string, revision: number) {
  const r = await (await api()).designer.removeFilter(system, id, revision);
  if (!r.ok) return { error: r.error.message };
  revalidatePath(`/systems/${system}`, "layout");
  return { revision: r.value.revision };
}
export async function saveFormula(system: string, formula: FormulaDraft, revision: number, id?: string) {
  const r = await (await api()).designer.saveFormula(system, formula, revision, id);
  if (!r.ok) return { error: r.error.message };
  revalidatePath(`/systems/${system}`, "layout");
  return { revision: r.value.revision };
}
export async function removeFormula(system: string, id: string, revision: number) {
  const r = await (await api()).designer.removeFormula(system, id, revision);
  if (!r.ok) return { error: r.error.message };
  revalidatePath(`/systems/${system}`, "layout");
  return { revision: r.value.revision };
}
export async function tryFilter(system: string, body: TryFilter) {
  const r = await (await api()).designer.tryFilter(system, body);
  return r.ok ? { result: r.value } : { error: r.error.message };
}
