import type { Campaign, Character, User, World } from "@tew/domain";

/**
 * Who may see and do what (Loren, 2026-11-29). Pure rules over who someone is and what they're looking at; services
 * check them before acting, and pages use them to show only what's someone's own. One login for every role:
 * - a GM authors only the worlds they created, and runs campaigns only in those (their own); as GM they see only that;
 * - anyone plays a campaign their character is in (a GM too, in someone else's campaign);
 * - every GM sees every user, and can create users and grant the GM role; only the admin (the first GM) revokes it.
 * Stored ownership and the screens arrive with "Multiple GMs" after PostgreSQL (docs/productization.md).
 */
type Owned = Pick<World, "ownerId">;

/** May author this world (its catalogue, maps, media, scripts). */
export const canAuthor = (u: User, world: Owned): boolean => u.gm && world.ownerId === u.id;

/** May run this campaign as its GM: their own campaign, in a world of their own. */
export const canRun = (u: User, campaign: Pick<Campaign, "ownerId">, world: Owned): boolean =>
  canAuthor(u, world) && campaign.ownerId === u.id;

/** May play in this campaign: one of its characters is theirs. */
export const canPlay = (u: User, charactersInCampaign: Pick<Character, "playerId">[]): boolean =>
  charactersInCampaign.some((c) => c.playerId === u.id);

/** The worlds someone sees as GM: their own. */
export const worldsToAuthor = <W extends Owned>(u: User, worlds: W[]): W[] => worlds.filter((w) => canAuthor(u, w));

/** May see the list of users, and create users. */
export const canManageUsers = (u: User): boolean => u.gm;

/** May make this user a GM. */
export const canGrantGm = (u: User, target: User): boolean => u.gm && !target.gm;

/** May take the GM role from this user: the admin only, and never from themselves (there's always an admin GM). */
export const canRevokeGm = (u: User, target: User): boolean => u.admin && target.gm && target.id !== u.id;
