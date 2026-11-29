import type { User, UserId } from "@tew/domain";

/** A user as created: the repository gives them an id; anyone but a GM starts with a temporary password to change. */
export type NewUser = Pick<User, "name" | "username" | "contact" | "roles">;

/**
 * Users and their logins, as stored. Users belong to the platform, not a world or campaign, so these calls take no
 * scope. Passwords go in and are checked here, and never come back out.
 * Contract: contracts/users.ts.
 */
export interface UserRepository {
  /** A new user; non-GMs must change their password when they first sign in. */
  create(user: NewUser, password: string): User;
  /** The user with this username and password, if both match. */
  byCredentials(username: string, password: string): User | undefined;
  /** A new password; they needn't change it again. */
  setPassword(id: UserId, password: string): void;
  /** The first admin (created at first start). */
  admin(): User | undefined;
  user(id: UserId): User | undefined;
  /** Everyone, by name. */
  users(): User[];
  /** A user's name and contact (never the admin's here); they sign in with their name, so their username follows it. */
  updateUser(id: UserId, changes: { name: string; contact: string }): void;
  /** Removes a user (never the admin) and ends their logins; characters they played lose their player. */
  deleteUser(id: UserId): void;

  /** Signs a user in: a new login token for their cookie. */
  startLogin(id: UserId): string;
  /** Whose login this token is, if it's still signed in. */
  userByLogin(token: string): User | undefined;
  /** Signs that login out. */
  endLogin(token: string): void;
}
