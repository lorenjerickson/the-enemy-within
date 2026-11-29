import type { User, UserId } from "@tew/domain";

/** A user as created: the repository gives them an id; a player starts with a temporary password to change. */
export type NewUser = Pick<User, "name" | "username" | "contact" | "role">;

/**
 * Users and their logins, as stored. Users belong to the platform, not a world or campaign, so these calls take no
 * scope. Passwords go in and are checked here, and never come back out.
 * Contract: contracts/users.ts.
 */
export interface UserRepository {
  /** A new user; players must change their password when they first sign in, the GM needn't. */
  create(user: NewUser, password: string): User;
  /** The user with this username and password, if both match. */
  byCredentials(username: string, password: string): User | undefined;
  /** A new password; they needn't change it again. */
  setPassword(id: UserId, password: string): void;
  gm(): User | undefined;
  /** A player (never the GM) by id. */
  player(id: UserId): User | undefined;
  /** The players, by name. */
  players(): User[];
  /** A player's name and contact; they sign in with their name, so their username follows it. */
  updatePlayer(id: UserId, changes: { name: string; contact: string }): void;
  /** Removes a player (never the GM) and ends their logins; characters they played lose their player. */
  deletePlayer(id: UserId): void;

  /** Signs a user in: a new login token for their cookie. */
  startLogin(id: UserId): string;
  /** Whose login this token is, if it's still signed in. */
  userByLogin(token: string): User | undefined;
  /** Signs that login out. */
  endLogin(token: string): void;
}
