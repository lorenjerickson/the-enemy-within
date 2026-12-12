/**
 * Usage per world per day (G0d D22a; G0c EV52): what a world spends, written by the services that spend it, for the
 * admin's usage view later. No caps (G0c question 6). G6 counts media: bytes stored by uploads, and bytes handed out
 * as viewing links (the browser fetches from the bucket directly, so a link given is the nearest the API sees).
 */
import type { Scope } from "./scope.ts";

export type UsageKind = "media-stored" | "media-viewed";
export type UsageDay = { day: string; kind: UsageKind; count: number; bytes: number };

export interface UsageRepository {
  /** Adds to today's (UTC) count and bytes of a kind for the scope's world. */
  record(scope: Scope, kind: UsageKind, count: number, bytes: number): Promise<void>;
  /** The world's days, oldest first. */
  days(scope: Scope): Promise<UsageDay[]>;
}

export const today = (now = new Date()) => now.toISOString().slice(0, 10);
