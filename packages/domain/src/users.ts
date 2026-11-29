import { z } from "zod";
import { UserId } from "./ids.ts";

/**
 * People using the app (the platform, above worlds): the GM and players (docs/domain-language.md). A login is one
 * signed-in browser (a token in a cookie); "session" always means a game night (GameSession). Passwords never leave the
 * repository; Auth0 replaces them in Phase 7. Who the GM is acting as (a player, a token) is per request, not stored here.
 */
export const Role = z.enum(["gm", "player"]);
export type Role = z.infer<typeof Role>;

export const User = z.object({
  id: UserId,
  name: z.string().min(1),
  username: z.string().min(1), // players sign in with their name
  contact: z.string().nullable(),
  role: Role,
  mustChangePassword: z.boolean(), // a player's temporary password, until they change it
});
export type User = z.infer<typeof User>;
