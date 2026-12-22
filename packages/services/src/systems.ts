/**
 * V1 (docs/figma-journeys.md, "V1 in detail"): a system designer's own systems, each a whole bundle (the format the
 * platform runs systems from). Only their owner sees or changes one in V1; sharing comes later (V8).
 */
import type { UserId } from "@wanderlust/domain";

export type StoredSystem = {
  id: string;
  ownerId: UserId;
  name: string;
  bundle: Record<string, unknown>;
  /** The system it was started from, by id and name, shown only: nothing links a copy to its source. */
  startedFrom: { id: string; name: string } | null;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
};

export interface SystemsRepository {
  /** The owner's systems, newest first. */
  mine(ownerId: UserId): Promise<StoredSystem[]>;
  /** One of the owner's systems (another's is as good as missing). */
  byId(ownerId: UserId, id: string): Promise<StoredSystem | undefined>;
  create(s: Omit<StoredSystem, "revision" | "createdAt" | "updatedAt">): Promise<StoredSystem>;
  /** Changes the name or the bundle, if the revision is still `revision` ("stale" otherwise). */
  change(ownerId: UserId, id: string, revision: number, to: { name?: string; bundle?: Record<string, unknown> }): Promise<StoredSystem>;
}
