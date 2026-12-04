/**
 * Something in play changed (productization Phase 3, P3-1): /play is rebuilt for whoever asks next, and the live-play
 * API tells the campaign's open play pages to ask now. Server code only. Without the API running (as on Fly until it's
 * deployed) the pages keep refreshing every 3 seconds.
 */
import { revalidatePath } from "next/cache";
import { currentScope } from "@/lib/services";

export function playChanged(): void {
  revalidatePath("/play");
  const url = `${process.env.API_URL ?? "http://localhost:3001"}/campaigns/${currentScope().campaignId}/changed`;
  void fetch(url, { method: "POST", headers: { "x-tew-key": process.env.API_KEY ?? "dev-only-key" } }).catch(() => {}); // not waited for
}
