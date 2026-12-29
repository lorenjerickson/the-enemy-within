"use server";
import { revalidatePath } from "next/cache";
import type { ChangeMedia, MediaAsset, MediaFilter, MediaUser, UploadRequest, UploadTicket } from "@wanderlust/contracts";
import { api } from "../lib/api";
import type { Answer } from "./drafts-actions";

/**
 * The media screens' server actions (G6): each goes through the typed client with the person's token, which never
 * reaches the browser. An upload is three steps: `startUpload` gets a ticket here, the browser sends the bytes
 * straight to object storage (lib/upload.ts), and `finishUpload` registers the asset here.
 */
const message = (e: { error: string; message: string }) => (e.error === "invalid" ? "Please check what you entered." : e.message);
const library = (w: string) => `/worlds/${w}/media`;

export async function listMedia(w: string, filter: MediaFilter = {}): Promise<Answer<MediaAsset[]>> {
  const r = await (await api()).world(w).media.list(filter);
  return r.ok ? { ok: true, value: r.value.assets } : { ok: false, message: message(r.error) };
}

export async function startUpload(w: string, request: UploadRequest): Promise<Answer<UploadTicket>> {
  const r = await (await api()).world(w).media.ticket(request);
  return r.ok ? r : { ok: false, message: message(r.error) };
}

export async function finishUpload(w: string, assetId: string): Promise<Answer<MediaAsset>> {
  const r = await (await api()).world(w).media.register(assetId);
  if (!r.ok) return { ok: false, message: message(r.error) };
  revalidatePath(library(w));
  return r;
}

/** Makes a picture of what's described, in the world's media. */
export async function generateMedia(w: string, description: string): Promise<Answer<MediaAsset>> {
  const r = await (await api()).world(w).media.generate(description);
  if (!r.ok) return { ok: false, message: message(r.error) };
  revalidatePath(library(w));
  return r;
}

export async function changeMedia(w: string, assetId: string, change: ChangeMedia): Promise<Answer<MediaAsset>> {
  const r = await (await api()).world(w).media.change(assetId, change);
  if (!r.ok) return { ok: false, message: message(r.error) };
  revalidatePath(library(w));
  return r;
}

export async function removeMedia(w: string, assetId: string): Promise<Answer<null> & { inUse?: MediaUser[] }> {
  const r = await (await api()).world(w).media.remove(assetId);
  if (!r.ok) return { ok: false, message: message(r.error), inUse: r.inUse };
  revalidatePath(library(w));
  return { ok: true, value: null };
}
