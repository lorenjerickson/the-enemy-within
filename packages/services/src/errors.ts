/**
 * What a repository or service refuses with. The kinds are the API's errors (G0e API-3), so the API maps them one to
 * one; the services don't import the contracts package (dependency rules), so they're named here too.
 */
export type ServiceErrorKind = "refused" | "forbidden" | "not-found" | "conflict" | "invalid";

export class ServiceError extends Error {
  constructor(
    readonly kind: ServiceErrorKind,
    message: string,
    /** For "refused": a reason code for code (the message is for the screen). */
    readonly reason?: string,
  ) {
    super(message);
    this.name = "ServiceError";
  }
}

export const refused = (reason: string, message: string) => new ServiceError("refused", message, reason);
export const forbidden = (message: string) => new ServiceError("forbidden", message);
/** Missing, or outside the caller's world: the same answer, so existence isn't leaked (API-3). */
export const notFound = (message = "Not found.") => new ServiceError("not-found", message);
/** A stale base revision (API-9). */
export const conflict = (message = "Someone else saved a newer revision first.") => new ServiceError("conflict", message);
export const invalid = (message: string) => new ServiceError("invalid", message);

export const isServiceError = (e: unknown, kind?: ServiceErrorKind): e is ServiceError =>
  e instanceof ServiceError && (kind === undefined || e.kind === kind);
