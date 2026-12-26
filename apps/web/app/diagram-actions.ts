"use server";
import type { Diagram } from "@wanderlust/contracts";
import { api } from "../lib/api";
import { revalidatePath } from "next/cache";
export async function saveDiagram(id: string, diagram: Diagram, revision: number) {
  const r = await (await api()).designer.saveDiagram(id, diagram, revision);
  if (!r.ok) return { error: r.error.message };
  revalidatePath(`/systems/${id}`, "layout");
  return { revision: r.value.revision, diagram: r.value.diagram, drawn: r.value.drawn };
}
