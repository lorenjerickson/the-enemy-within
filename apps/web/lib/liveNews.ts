/**
 * Telling the live-play API (productization Phase 3): something changed in play, or a walk, a ping or a script's effect
 * was recorded on a level. Server code only; not waited for, and nothing happens if the API isn't running.
 */
import { currentScope } from "@/lib/services";

export const tellLive = (what: string, body?: object): void =>
  void fetch(`${process.env.API_URL ?? "http://localhost:3001"}/campaigns/${currentScope().campaignId}/${what}`, {
    method: "POST",
    headers: { "x-tew-key": process.env.API_KEY ?? "dev-only-key", ...(body ? { "content-type": "application/json" } : {}) },
    body: body && JSON.stringify(body),
  }).catch(() => {});

/** A walk, a ping or a script's effect was recorded on a level: the campaign's maps fetch it now (P3-2). */
export const liveNews = (kind: "walk" | "ping" | "fx", levelId: number): void => tellLive("news", { kind, levelId });
