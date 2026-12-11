import type { AccountRole, InvitationId, UserId } from "@wanderlust/domain";

/**
 * Accounts, roles and invitations (G0b M1, M2; G0d D7; check 6 S10). No passwords and no sign-in: Auth0 signs people
 * in (G2), and this repository only holds who they are. Accounts aren't in a world (EV45).
 */
export type Account = {
  id: UserId;
  email: string;
  roles: AccountRole[]; // sorted, each once
  /** A display name (G2); the email stands in while it is null. */
  name: string | null;
  auth0Subject: string | null;
  removedAt: Date | null;
};

export type Invitation = {
  id: InvitationId;
  email: string;
  roles: AccountRole[];
  invitedBy: UserId;
  userId: UserId; // the account it made
  createdAt: Date;
  sentAt: Date | null;
  acceptedAt: Date | null;
};

export interface AccountsRepository {
  /** Makes an account. An email already used (case aside) is a conflict. */
  create(email: string, roles: AccountRole[], name?: string | null): Promise<Account>;
  /** Sets the display name (blank clears it). */
  rename(id: UserId, name: string | null): Promise<Account>;
  byId(id: UserId): Promise<Account | undefined>;
  /** Case aside. */
  byEmail(email: string): Promise<Account | undefined>;
  /** Every account, removed ones included, by email. */
  list(): Promise<Account[]>;
  /** Gives a role (no change if it's held already). */
  grant(id: UserId, role: AccountRole): Promise<void>;
  /** Takes a role. Refused ("last-admin") if it would leave no admin with an account (A4). */
  revoke(id: UserId, role: AccountRole): Promise<void>;
  /** Marks an account removed; its identity stays (D2). Refused ("last-admin") for the last admin. */
  remove(id: UserId): Promise<void>;
  /** Invites someone by email: the invitation and its account, in one transaction (D7). An email in use is a conflict. */
  invite(invitedBy: UserId, email: string, roles: AccountRole[], name?: string | null): Promise<Invitation>;
  invitations(): Promise<Invitation[]>;
  /** The account an Auth0 identity is linked to (G2, API-6). */
  bySubject(subject: string): Promise<Account | undefined>;
  /**
   * Links an Auth0 identity to an account on its first sign-in (M1). The same link again changes nothing; a different
   * identity for an account that has one, or an identity already linked elsewhere, is a conflict.
   */
  linkSubject(id: UserId, subject: string): Promise<Account>;
  /**
   * The first admin, from the deployment's settings (API-6a): only while no account holds admin, makes the account with
   * that email (or takes the existing one) with admin and gm. Once an admin exists it does nothing: undefined.
   */
  firstAdmin(email: string): Promise<Account | undefined>;
  markSent(id: InvitationId): Promise<void>;
  markAccepted(id: InvitationId): Promise<void>;
  /**
   * Revokes an invitation not yet accepted: the invitation and the account it made go, so the address can be invited
   * again (Loren, 2026-12-11). Refused ("accepted") once accepted or signed in; not found if there's no such invitation.
   */
  revokeInvitation(id: InvitationId): Promise<void>;
}
