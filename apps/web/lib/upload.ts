"use client";
import { checkMediaFile, xhrPut } from "@wanderlust/client";
import { kindOfType, type MediaAsset, type MediaUse } from "@wanderlust/contracts";
import { startSound } from "../app/diagram-actions";
import { finishUpload, startUpload } from "../app/media-actions";
import type { Answer } from "../app/drafts-actions";

/**
 * Uploads one file to a world's media from the browser (G6, API-21): checked first (type and size, in the approved
 * wording), a ticket from the server, the bytes straight to object storage with progress (0 to 1), then registered.
 */
export async function uploadFile(w: string, file: File, use: MediaUse, progress: (fraction: number) => void): Promise<Answer<MediaAsset>> {
  const bad = checkMediaFile(file);
  if (bad) return { ok: false, message: bad.message };
  const ticket = await startUpload(w, { name: file.name, contentType: file.type, bytes: file.size, use });
  if (!ticket.ok) return ticket;
  if (!(await xhrPut(ticket.value, file, progress))) return { ok: false, message: `${file.name} couldn't be sent. Try again.` };
  return finishUpload(w, ticket.value.assetId);
}
/** What's wrong with a file as a sound, if anything is. */
export const soundProblem = (file: File) => (kindOfType(file.type) === "audio" ? checkMediaFile(file)?.message : `${file.name} isn’t a sound.`);
/** Uploads a sound for a system's own effects, the same way: what the system is saved with. */
export async function uploadSound(system: string, file: File, progress: (fraction: number) => void): Promise<Answer<{ id: string; name: string; contentType: string }>> {
  const r = await startSound(system, { name: file.name, contentType: file.type, bytes: file.size, use: "other" });
  if ("error" in r) return { ok: false, message: r.error };
  if (!(await xhrPut(r.ticket, file, progress))) return { ok: false, message: `${file.name} couldn’t be sent. Try again.` };
  return { ok: true, value: { id: r.ticket.assetId, name: file.name.slice(0, 200), contentType: file.type } };
}
