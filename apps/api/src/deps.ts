import type { AccountsRepository, AuthoringRepository, MediaRepository, RunsRepository, ScopesRepository, SystemsRepository, UsageRepository } from "@wanderlust/services";

/** What the API is built from, so tests can give it in-memory stores and their own token keys. */
export type Repos = {
  accounts: AccountsRepository; scopes: ScopesRepository; authoring: AuthoringRepository; runs: RunsRepository;
  media: MediaRepository; usage: UsageRepository; systems: SystemsRepository;
};
export type Settings = { firstAdminEmail: string | null; appBaseUrl: string };
export const REPOS = Symbol("repos");
export const VERIFY = Symbol("verify");
export const SETTINGS = Symbol("settings");
export const MAILER = Symbol("mailer");
/** The media bucket (G6), or null when object storage isn't set up: the media routes then refuse. */
export const OBJECTS = Symbol("objects");
/** Makes a picture from a description, or null when no service for it is set up: generating one then refuses. */
export type MakePicture = (description: string) => Promise<{ bytes: Uint8Array; contentType: string }>;
export const PICTURES = Symbol("pictures");

/**
 * What a system's rules read of the things in a run besides their names and where they stand: given the things on the map
 * by token, it answers the things that aren't on it (what can be chosen from a list), and can give more values than their
 * entities start with. Outside tests there are none.
 */
export type Values = (things: Map<string, import("@wanderlust/engine/system/on-the-map").Thing>) => import("@wanderlust/engine/system/on-the-map").Thing[];
export const VALUES = Symbol("values");
export const noValues: Values = () => [];

/** How long a second of an active action is, in milliseconds; null in tests, which let each one pass themselves. */
export const SECOND = Symbol("second");

/** Where committed draft changes are announced (the gateway's drafts rooms, G3); a no-op until the gateway is up. */
export type Drafts = { changed(change: import("@wanderlust/contracts").DraftsChanged): void };
export const DRAFTS = Symbol("drafts");
export const noDrafts: Drafts = { changed() {} };
