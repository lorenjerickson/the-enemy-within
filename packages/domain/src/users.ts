import { z } from "zod";
import { UserId } from "./ids.ts";

/**
 * People using the app (the platform, above worlds) (docs/domain-language.md), each with any set of roles (Loren,
 * 2026-11-29): a role is a named grant, never implied by another. What each allows: @wanderlust/services/access (G2: over accounts, G0b M4). One login for
 * every role: what someone may see and do follows from their roles and where they are.
 * A login is one signed-in browser (a token in a cookie); "session" always means a game night (GameSession). Passwords
 * never leave the repository; Auth0 replaces them in Phase 7. Who a GM is acting as (a player, a token) is per request.
 */

/**
 * - player: plays in campaigns their characters are in;
 * - gm: authors worlds and runs campaigns, only their own;
 * - admin: looks after users and roles (the first GM gets it at first start; admins grant it, at most 3 in all; only
 *   an admin revokes the GM role).
 * Coming: spectator (watches a campaign). A new role is a new value here and its rules in access.ts.
 */
export const Role = z.enum(["player", "gm", "admin"]);
export type Role = z.infer<typeof Role>;

export const User = z.object({
  id: UserId,
  name: z.string().min(1),
  username: z.string().min(1), // players sign in with their name
  contact: z.string().nullable(),
  roles: z.array(Role).refine((r) => new Set(r).size === r.length, "each role once"),
  mustChangePassword: z.boolean(), // a player's temporary password, until they change it
});
export type User = z.infer<typeof User>;
