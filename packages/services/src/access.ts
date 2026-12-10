import type { Campaign, Character, Role, User, World } from "@wanderlust/domain";

/**
 * Who may see and do what (Loren, 2026-11-29). Pure rules over someone's roles and what they're looking at; services
 * check them before acting, and pages use them to show only what's someone's own. One login for every role; a role is
 * granted, never implied by another:
 * - gm: authors only the worlds they created, and runs campaigns only in those; as GM they see only that;
 * - player: plays a campaign their character is in (a GM with the player role too, in someone else's campaign);
 * - gm and admin: see every user and create users; any GM grants the GM and player roles; only an admin revokes the
 *   GM role (never their own: there's always one);
 * - admin: first start gives it to the first GM; only an admin grants it, to at most MAX_ADMINS users in all; it isn't
 *   revoked here.
 * Stored roles and ownership, and the screens, arrive with "Multiple GMs" after PostgreSQL (docs/productization.md).
 */
type Owned = Pick<World, "ownerId">;

/** Whether this user (if anyone is signed in) has this role. */
export const has = (u: User | undefined, role: Role): boolean => !!u && u.roles.includes(role);

/** May author this world (its catalogue, maps, media, scripts). */
export const canAuthor = (u: User, world: Owned): boolean => has(u, "gm") && world.ownerId === u.id;

/** May run this campaign as its GM: their own campaign, in a world of their own. */
export const canRun = (u: User, campaign: Pick<Campaign, "ownerId">, world: Owned): boolean =>
  canAuthor(u, world) && campaign.ownerId === u.id;

/** May play in this campaign: a player, and one of its characters is theirs. */
export const canPlay = (u: User, charactersInCampaign: Pick<Character, "playerId">[]): boolean =>
  has(u, "player") && charactersInCampaign.some((c) => c.playerId === u.id);

/** The worlds someone sees as GM: their own. */
export const worldsToAuthor = <W extends Owned>(u: User, worlds: W[]): W[] => worlds.filter((w) => canAuthor(u, w));

/** May see the list of users, and create users. */
export const canManageUsers = (u: User): boolean => has(u, "gm") || has(u, "admin");

/** At most this many admins at once (Loren, 2026-11-29). */
export const MAX_ADMINS = 3;

/** May give this user this role (one they haven't got). `admins`: how many users have the admin role now. */
export function canGrant(u: User, target: User, role: Role, admins: number): boolean {
  if (has(target, role)) return false;
  if (role === "gm" || role === "player") return has(u, "gm");
  if (role === "admin") return has(u, "admin") && admins < MAX_ADMINS;
  return false;
}

/** May take this role from this user. */
export function canRevoke(u: User, target: User, role: Role): boolean {
  if (!has(target, role)) return false;
  if (role === "gm") return has(u, "admin") && target.id !== u.id;
  if (role === "player") return has(u, "gm");
  return false; // admin: never taken here
}
