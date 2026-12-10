/**
 * Something in play changed (productization Phase 3, P3-1): /play is rebuilt for whoever asks next, and the live-play
 * API tells the campaign's open play pages to ask now. Server code only. Without the API running (as on Fly until it's
 * deployed) the pages keep refreshing every 3 seconds.
 */
import { revalidatePath } from "next/cache";
import { tellLive } from "@/lib/liveNews";
export { liveNews } from "@/lib/liveNews";

export function playChanged(): void {
  revalidatePath("/world/[world]/campaign/[campaign]/run/[run]/play", "page");
  tellLive("changed");
}
