import type { AccountRole, UserId } from "@wanderlust/domain";
import type { Account } from "./accounts.ts";
import type { Acting, Scope } from "./scope.ts";

/**
 * Who may do what (G2 task 3): pure rules over an account, where it is and what it made (G0a A1, A4, A5; G0b M3, M4;
 * G0e API-7, API-8). Each answers with a refusal (a reason code and a message for the screen) or undefined when it's
 * allowed; the repositories and the API's guard turn a refusal into an error. A role is a grant, never implied by
 * another; a removed account holds none.
 */
export type Refusal = { reason: string; message: string };
const no = (reason: string, message: string): Refusal => ({ reason, message });

export const has = (a: Pick<Account, "roles" | "removedAt"> | undefined, role: AccountRole): boolean =>
  !!a && !a.removedAt && a.roles.includes(role);

// ── roles (A4, M4) ──

/** Whether `by` may give `target` this role. A GM grants gm, player and spectator; only an admin grants admin. */
export function grantRefusal(by: Account, target: Account, role: AccountRole): Refusal | undefined {
  if (target.removedAt) return no("removed", "That account has been removed.");
  if (role === "admin") return has(by, "admin") ? undefined : no("admin-only", "Only an admin can grant admin.");
  // V1 (Loren, 2026-12-22: "new system designer role"): given by admin, as admin is.
  if (role === "designer") return has(by, "admin") ? undefined : no("admin-only", "Only an admin can make someone a system designer.");
  return has(by, "gm") || has(by, "admin") ? undefined : no("gm-only", "Only a GM or an admin can grant roles.");
}

/**
 * Whether `by` may take this role from `target`. Only an admin takes gm, never their own; admins take admin, never
 * the last one (`admins`: how many accounts hold admin now); a GM takes player and spectator.
 */
export function revokeRefusal(by: Account, target: Account, role: AccountRole, admins: number): Refusal | undefined {
  if (role === "gm") {
    if (!has(by, "admin")) return no("admin-only", "Only an admin can take the GM role.");
    return by.id === target.id ? no("own-gm", "An admin can't take their own GM role.") : undefined;
  }
  if (role === "designer") return has(by, "admin") ? undefined : no("admin-only", "Only an admin can take the system designer role.");
  if (role === "admin") {
    if (!has(by, "admin")) return no("admin-only", "Only an admin can take the admin role.");
    return has(target, "admin") && admins <= 1 ? no("last-admin", "There must always be an admin.") : undefined;
  }
  return has(by, "gm") || has(by, "admin") ? undefined : no("gm-only", "Only a GM or an admin can take roles.");
}

/** While there's only one admin, the users page suggests naming a second (A4). */
export const suggestSecondAdmin = (admins: number): boolean => admins === 1;

// ── standing at an address (M4, API-7) ──

/** What the store knows about a user at a proved address chain. */
export type Standing = {
  account: Account;
  level: Scope["level"];
  /** The world's GM. */
  worldGm: UserId;
  /** A run's GM has admitted this user as a spectator (only at a run). */
  admitted: boolean;
  /** One of this user's characters is in this run (only at a run; characters arrive with the play slices). */
  playsHere: boolean;
  /** F3c: they've joined this campaign by its GM's invitation (only at a campaign). */
  joined?: boolean;
};

/**
 * Whether the user may act in this role here. GM: the world's GM, holding gm (a GM in another GM's world is a player
 * or spectator there and nothing more). Player: through a character in the run. Spectator: admitted to the run.
 * Admin: outside worlds only, so never at a world address (inside a world an admin is whatever else they are).
 */
export function actingRefusal(as: Acting, s: Standing): Refusal | undefined {
  switch (as) {
    case "gm":
      return has(s.account, "gm") && s.worldGm === s.account.id ? undefined : no("not-gm", "Only the world's GM can act as its GM.");
    case "player":
      if (s.level === "campaign" && s.joined) return undefined; // F3c: making and reading their own character
      return s.level === "run" && s.playsHere ? undefined : no("no-character", "You have no character here.");
    case "spectator":
      return s.level === "run" && s.admitted && has(s.account, "spectator") ? undefined : no("not-admitted", "You haven't been admitted to watch this run.");
    case "admin":
      return no("admin-outside-worlds", "Admin rights are outside worlds.");
  }
}

// ── authoring and acting as a character (API-8, P5b-9) ──

/** Whether this scope may author. Only as GM, and never while the GM is acting as a character. */
export function authoringRefusal(scope: Pick<Scope, "as">, actingAs?: string | null): Refusal | undefined {
  if (scope.as !== "gm") return no("not-gm", "Only the world's GM can author it.");
  return actingAs ? no("acting-as", "You're playing as a character. Go back to GM to change the world.") : undefined;
}

/** Whether a user may act as this character's actor: a player only their own character; the GM any in their run. */
export function actingAsRefusal(scope: Pick<Scope, "as" | "userId">, character: { playerUserId: UserId | null }): Refusal | undefined {
  if (scope.as === "gm") return undefined;
  if (scope.as === "player" && character.playerUserId === scope.userId) return undefined;
  return no("not-your-character", "That isn't your character.");
}
