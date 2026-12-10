import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { has } from "@tew/services/access";
import { services } from "@/lib/services";
import { formatActAs, parseActAs, resolveActor, type ActAs, type Viewer } from "@/lib/actor";

const COOKIE = "login"; // the login token (renamed from "session" on 2026-11-30: everyone signed in once more)

export async function login(username: string, password: string): Promise<boolean> {
  const signed = services.users.signIn(username, password);
  if (!signed) return false;
  (await cookies()).set(COOKIE, signed.token, { httpOnly: true, sameSite: "lax", path: "/" });
  return true;
}

/** Who is logged in, whatever they're doing (the GM, even while playing a player). */
export async function loggedInUser(): Promise<Viewer | undefined> {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? services.users.signedIn(token) : undefined;
}

const ACT_AS = "act_as";

/**
 * Who the app is for right now: the logged-in user; or, while the GM acts as someone in the running session, that
 * absent player (playedBy), a present player they're watching (playedBy + watching), or the GM playing a creature
 * token (actingToken). See resolveActor.
 */
export async function currentUser(): Promise<Viewer | undefined> {
  const user = await loggedInUser();
  if (!user || !has(user, "gm")) return user;
  return resolveActor(user, parseActAs((await cookies()).get(ACT_AS)?.value));
}

/** The GM acts as a token (a creature, or a player's character), a player, or (null) goes back to being the GM. */
export async function setActingAs(who: ActAs | null): Promise<void> {
  const jar = await cookies();
  if (who) jar.set(ACT_AS, formatActAs(who), { httpOnly: true, sameSite: "lax", path: "/" });
  else jar.delete(ACT_AS);
}

/** Call at the top of every protected page. */
export async function requireUser(): Promise<Viewer> {
  const user = await currentUser();
  if (!user) redirect("/login");
  // Their own first login asks for a new password; the GM playing them isn't asked (it's not theirs to set).
  if (user.mustChangePassword && !user.playedBy) redirect("/change-password");
  return user;
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) services.users.signOut(token);
  jar.delete(COOKIE);
}

/** The GM (also while they're playing an absent player). */
export async function requireGm(): Promise<Viewer> {
  const user = await loggedInUser();
  if (!user) redirect("/login");
  if (!has(user, "gm")) redirect("/");
  return user;
}
