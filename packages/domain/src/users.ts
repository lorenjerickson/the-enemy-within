import { z } from "zod";
import { UserId } from "./ids.ts";

/**
 * People using the app (the platform, above worlds) (docs/domain-language.md). Anyone can be a player (their characters
 * join campaigns); a GM may also author worlds and run campaigns, only their own (access rules: @tew/services/access).
 * The first GM, created at first start, is the admin: any GM can grant the GM role, only the admin can revoke it. One
 * login for every role: what someone may see and do follows from who they are and where they are.
 * A login is one signed-in browser (a token in a cookie); "session" always means a game night (GameSession). Passwords
 * never leave the repository; Auth0 replaces them in Phase 7. Who a GM is acting as (a player, a token) is per request.
 */

export const User = z.object({
  id: UserId,
  name: z.string().min(1),
  username: z.string().min(1), // players sign in with their name
  contact: z.string().nullable(),
  gm: z.boolean(), // may author worlds and run campaigns (their own)
  admin: z.boolean(), // the first GM: may revoke the GM role
  mustChangePassword: z.boolean(), // a player's temporary password, until they change it
});
export type User = z.infer<typeof User>;
