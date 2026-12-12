"use client";
import { checkMediaFile, xhrPut } from "@wanderlust/client";
import type { MediaAsset, MediaUse } from "@wanderlust/contracts";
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
