import type { CampaignId, RunId, UserId, WorldId } from "@wanderlust/domain";

/**
 * Where a call applies, and who is making it (check 6 S2; G0c EV47; G0d D23). A scope is **proved**: only the scopes
 * repository makes one, after checking the address chain (run in campaign in world) and the caller's standing there,
 * so nothing can pass an unchecked id. There is no default world, campaign or run (`SINGLE` is gone): every call
 * carries its scope, and the database enforces its world (row-level security).
 *
 * G1 proves the chain and that a GM is the world's GM; the rest of the rights (players, spectators, admins) is G2's.
 */
export type Acting = "gm" | "player" | "spectator" | "admin";

declare const proved: unique symbol;
type Proved<T> = Readonly<T> & { readonly [proved]: true };

export type WorldScope = Proved<{ level: "world"; worldId: WorldId; userId: UserId; as: Acting }>;
export type CampaignScope = Proved<{ level: "campaign"; worldId: WorldId; campaignId: CampaignId; userId: UserId; as: Acting }>;
export type RunScope = Proved<{ level: "run"; worldId: WorldId; campaignId: CampaignId; runId: RunId; userId: UserId; as: Acting }>;
export type Scope = WorldScope | CampaignScope | RunScope;
/** Where authoring writes: a world's layer or a campaign's (G0e API-9). A run's changes are events (G4). */
export type AuthoringScope = WorldScope | CampaignScope;
/** F3d: where artifacts can be read: an authoring scope, or a run (its pins and its own layer, D12). */
export type ReadScope = AuthoringScope | RunScope;

/** What a caller asks for before it's proved: ids from a URL (G0e API-5). */
export type Address = { worldId: WorldId; campaignId?: CampaignId; runId?: RunId };

/**
 * For repository implementations only: stamps a scope as proved. Call it after the checks `ScopesRepository.prove`
 * documents, never from a caller.
 */
export const stampProved = <S extends Scope>(s: Omit<S, typeof proved>): S => Object.freeze({ ...s }) as S;
