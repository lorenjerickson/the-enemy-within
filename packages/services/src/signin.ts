import type { Account, AccountsRepository } from "./accounts.ts";
import { refused } from "./errors.ts";

/** What a verified Auth0 access token says about its holder (G0e API-6). */
export type Claims = {
  subject: string;
  email: string | null;
  /** Where the token carries no email, how to ask for the verified one (Auth0's userinfo); only on a first sign-in. */
  loadEmail?: () => Promise<string | null>;
};

/**
 * Finds the account a verified token belongs to (G2; M1, J7, API-6a): by its Auth0 identity; on a first sign-in by
 * its proven email, linking the identity and marking the invitation accepted; on an empty server, the settings' first
 * admin. Refused "no-account" for an email nobody invited, and for a removed account.
 */
export async function signIn(accounts: AccountsRepository, claims: Claims, firstAdminEmail?: string | null): Promise<Account> {
  const linked = await accounts.bySubject(claims.subject);
  if (linked) return usable(linked, claims.email);
  const email = (claims.email ?? (await claims.loadEmail?.()) ?? null)?.trim();
  if (!email) throw noAccount(null);
  let account = await accounts.byEmail(email);
  if (!account && firstAdminEmail && firstAdminEmail.trim().toLowerCase() === email.toLowerCase()) {
    account = await accounts.firstAdmin(email);
  }
  if (!account) throw noAccount(email);
  usable(account, email);
  const done = await accounts.linkSubject(account.id, claims.subject);
  for (const inv of await accounts.invitations()) {
    if (inv.userId === account.id && !inv.acceptedAt) await accounts.markAccepted(inv.id);
  }
  return done;
}

const usable = (a: Account, email: string | null) => {
  if (a.removedAt) throw noAccount(email ?? a.email);
  return a;
};
const noAccount = (email: string | null) =>
  refused("no-account", email ? `There's no account for ${email}. Ask your GM for an invitation.` : "Your sign-in didn't include an email address.");
