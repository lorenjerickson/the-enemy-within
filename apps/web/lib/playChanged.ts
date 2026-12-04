/**
 * Something in play changed (productization Phase 3, P3-1): /play is rebuilt for whoever asks next, and the live-play
 * API tells the campaign's open play pages to ask now. Server code only. Without the API running (as on Fly until it's
 * deployed) the pages keep refreshing every 3 seconds.
 */
import { revalidatePath } from "next/cache";
import { currentScope } from "@/lib/services";

const tell = (what: string, body?: object) =>
  void fetch(`${process.env.API_URL ?? "http://localhost:3001"}/campaigns/${currentScope().campaignId}/${what}`, {
    method: "POST",
    headers: { "x-tew-key": process.env.API_KEY ?? "dev-only-key", ...(body ? { "content-type": "application/json" } : {}) },
    body: body && JSON.stringify(body),
  }).catch(() => {}); // not waited for

export function playChanged(): void {
  revalidatePath("/play");
  tell("changed");
}

/** A walk, a ping or a script's effect was recorded on a level: the campaign's maps fetch it now (P3-2). */
export const liveNews = (kind: "walk" | "ping" | "fx", levelId: number): void => tell("news", { kind, levelId });
