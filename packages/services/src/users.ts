import type { User, UserId } from "@wanderlust/domain";
import { canManageUsers, has } from "./access.ts";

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

/** Someone tried something their roles don't allow (pages show only what's allowed; this is the server's own check). */
export class NotAllowed extends Error {}

/** Signing in and out, and looking after users (GMs and admins). */
export interface UsersService {
  /** Whether first start is done (an admin exists). */
  isSetUp(): boolean;
  /** First start: the first GM, with the admin and GM roles. Refused once there's an admin. */
  setUpAdmin(who: { name: string; username: string; contact: string | null }, password: string): User;
  /** The user and a new login token, if the username and password match. */
  signIn(username: string, password: string): { user: User; token: string } | undefined;
  /** Whose login this is, if it's signed in. */
  signedIn(token: string): User | undefined;
  signOut(token: string): void;
  /** Someone's own new password (the temporary one is then done with). */
  changePassword(id: UserId, password: string): void;

  /** Someone by id, for the server's own use (who a GM is acting as); never shown as a list. */
  find(id: UserId): User | undefined;
  /** Everyone, by name: for GMs and admins. */
  users(by: User): User[];
  /** The users with the player role, by name: whom characters can be given to, and fellow players' names (Phase 5b:
   *  only those in the campaign). */
  players(): User[];
  /** Adds a player with a temporary password they must change; they sign in with their name. */
  invite(by: User, who: { name: string; contact: string }, temporaryPassword: string): User;
  updateUser(by: User, id: UserId, changes: { name: string; contact: string }): void;
  /** Removes a user (never an admin); characters they played are kept, with no player. */
  deleteUser(by: User, id: UserId): void;
}

export function usersService(repo: UserRepository): UsersService {
  const manager = (by: User) => { if (!canManageUsers(by)) throw new NotAllowed("Only GMs and admins look after users."); };
  return {
    isSetUp: () => !!repo.admin(),
    setUpAdmin(who, password) {
      if (repo.admin()) throw new NotAllowed("First start is done: there's already an admin.");
      return repo.create({ ...who, roles: ["admin", "gm"] }, password);
    },
    signIn(username, password) {
      const user = repo.byCredentials(username, password);
      return user && { user, token: repo.startLogin(user.id) };
    },
    signedIn: (token) => repo.userByLogin(token),
    signOut: (token) => repo.endLogin(token),
    changePassword: (id, password) => repo.setPassword(id, password),
    find: (id) => repo.user(id),
    users(by) { manager(by); return repo.users(); },
    players: () => repo.users().filter((u) => has(u, "player")),
    invite(by, who, temporaryPassword) {
      manager(by);
      return repo.create({ name: who.name, username: who.name, contact: who.contact, roles: ["player"] }, temporaryPassword);
    },
    updateUser(by, id, changes) { manager(by); repo.updateUser(id, changes); },
    deleteUser(by, id) { manager(by); repo.deleteUser(id); },
  };
}
