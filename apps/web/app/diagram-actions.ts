"use server";
import type { Diagram, SystemSound, UploadRequest, UploadTicket } from "@wanderlust/contracts";
import { api } from "../lib/api";
import { revalidatePath } from "next/cache";
export async function saveDiagram(id: string, diagram: Diagram, revision: number) {
  const r = await (await api()).designer.saveDiagram(id, diagram, revision);
  if (!r.ok) return { error: r.error.message };
  revalidatePath(`/systems/${id}`, "layout");
  return { revision: r.value.revision, diagram: r.value.diagram, drawn: r.value.drawn };
}
/** The sounds a system was last saved with, each with a link to hear it by. */
export async function systemSounds(id: string): Promise<SystemSound[]> {
  const r = await (await api()).designer.sounds(id);
  return r.ok ? r.value.sounds : [];
}
/** A place to upload a sound of the system's. It's the system's once the drawing is saved with it. */
export async function startSound(id: string, request: UploadRequest): Promise<{ ticket: UploadTicket } | { error: string }> {
  const r = await (await api()).designer.soundTicket(id, request);
  return r.ok ? { ticket: r.value } : { error: r.error.message };
}
