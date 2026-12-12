/**
 * A world's media library (G6; G0b M26; G0d D22b; G0e API-21). An asset is an artifact (its `artifact` row, kind
 * media) with a `media_asset` row: name, kind, use, type and size, and where its bytes are. An upload starts pending
 * (a ticket was given) and becomes ready once its object is checked; its bytes never change. Only the world's GM
 * changes the library; a campaign or run uses the world's assets, never changes them.
 */
import type { ArtifactId, UserId } from "@wanderlust/domain";
import { conflict, notFound, refused } from "./errors.ts";
import { mediaKey, type ObjectStore } from "./objects.ts";
import type { AuthoringRepository } from "./authoring.ts";
import type { WorldScope, Scope } from "./scope.ts";

export type MediaKind = "image" | "audio" | "video";
export type MediaUse = "portrait" | "token" | "background" | "map" | "tile" | "ambient" | "other";

export type MediaRecord = {
  id: ArtifactId;
  worldId: string;
  name: string;
  kind: MediaKind;
  use: MediaUse;
  contentType: string;
  bytes: number;
  status: "pending" | "ready";
  createdBy: UserId;
  createdByName: string | null;
  createdAt: string;
};
export type NewMedia = Pick<MediaRecord, "name" | "kind" | "use" | "contentType" | "bytes">;

export interface MediaRepository {
  /** A pending asset for an upload about to happen (the world's GM). */
  begin(scope: WorldScope, media: NewMedia): Promise<MediaRecord>;
  /** Marks a pending asset ready (the world's GM). */
  ready(scope: WorldScope, id: ArtifactId): Promise<MediaRecord>;
  /** One asset the scope sees (a world's ready assets are seen from its campaigns and runs too); undefined if none. */
  get(scope: Scope, id: ArtifactId): Promise<MediaRecord | undefined>;
  /** The world's ready assets, newest first. */
  list(scope: Scope, filter?: { kind?: MediaKind; use?: MediaUse }): Promise<MediaRecord[]>;
  /** A new name or use (the world's GM). */
  change(scope: WorldScope, id: ArtifactId, change: { name?: string; use?: MediaUse }): Promise<MediaRecord>;
  /** Forgets an asset (the world's GM); the caller removes its object. */
  remove(scope: WorldScope, id: ArtifactId): Promise<void>;
  /** Pending assets begun before `before` (ISO), for clearing uploads never registered. */
  stale(scope: WorldScope, before: string): Promise<MediaRecord[]>;
}

/** What uses an asset: today, items whose image it is (more kinds join as they get pictures). */
export async function usersOf(authoring: Pick<AuthoringRepository, "list">, scope: WorldScope, id: string) {
  const items = await authoring.list(scope, "item");
  return items.filter((i) => (i.fields as { image?: string | null }).image === id).map((i) => ({ kind: "item", id: i.id, name: String(i.fields.name) }));
}

/** Seconds an upload ticket and a viewing link last (g6-tasks.md decision 2). */
export const UPLOAD_SECONDS = 600;
export const VIEW_SECONDS = 3600;
export const STALE_UPLOAD_MS = 24 * 3600 * 1000;

/** Registers an upload: its object must be there, with the size and type the ticket was for. */
export async function registerUpload(media: MediaRepository, objects: ObjectStore, scope: WorldScope, id: ArtifactId): Promise<MediaRecord> {
  const m = await media.get(scope, id);
  if (!m) throw notFound();
  if (m.status === "ready") return m;
  const o = await objects.head(mediaKey(scope.worldId, id));
  if (!o) throw refused("not-uploaded", "The file hasn't arrived yet.");
  if (o.bytes !== m.bytes || o.contentType !== m.contentType) {
    await objects.remove(mediaKey(scope.worldId, id));
    throw refused("mismatch", "The file that arrived isn't the one the upload was for.");
  }
  return media.ready(scope, id);
}

/** Removes an asset nothing uses: its record, then its object. */
export async function removeMedia(media: MediaRepository, objects: ObjectStore, authoring: Pick<AuthoringRepository, "list">, scope: WorldScope, id: ArtifactId) {
  if (!(await media.get(scope, id))) throw notFound();
  const users = await usersOf(authoring, scope, id);
  if (users.length) throw Object.assign(conflict("It's still used."), { details: { usedBy: users } });
  await media.remove(scope, id);
  await objects.remove(mediaKey(scope.worldId, id));
}

/** Clears the world's uploads never registered (begun over a day ago): their records and any object. */
export async function clearStale(media: MediaRepository, objects: ObjectStore, scope: WorldScope, now = Date.now()) {
  for (const m of await media.stale(scope, new Date(now - STALE_UPLOAD_MS).toISOString())) {
    await media.remove(scope, m.id);
    await objects.remove(mediaKey(scope.worldId, m.id));
  }
}
