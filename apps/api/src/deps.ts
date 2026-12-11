import type { AccountsRepository, AuthoringRepository, RunsRepository, ScopesRepository } from "@wanderlust/services";

/** What the API is built from, so tests can give it in-memory stores and their own token keys. */
export type Repos = { accounts: AccountsRepository; scopes: ScopesRepository; authoring: AuthoringRepository; runs: RunsRepository };
export type Settings = { firstAdminEmail: string | null; appBaseUrl: string };
export const REPOS = Symbol("repos");
export const VERIFY = Symbol("verify");
export const SETTINGS = Symbol("settings");
export const MAILER = Symbol("mailer");

/** Where committed draft changes are announced (the gateway's drafts rooms, G3); a no-op until the gateway is up. */
export type Drafts = { changed(change: import("@wanderlust/contracts").DraftsChanged): void };
export const DRAFTS = Symbol("drafts");
export const noDrafts: Drafts = { changed() {} };
