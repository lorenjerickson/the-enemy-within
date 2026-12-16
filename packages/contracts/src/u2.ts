import { z } from "zod";

// U2: the live connection's quality. The screen sends `live.ping` with its own clock's time; the gateway answers at
// once with the same time and its own, so the screen can measure the round trip (shown in the status bar, Q5).
export const LivePing = z.object({ sent: z.number() });
export type LivePing = z.infer<typeof LivePing>;
export const LivePong = z.object({ sent: z.number(), at: z.number() });
export type LivePong = z.infer<typeof LivePong>;
export const LIVE_EVENTS = { ping: "live.ping" } as const;
