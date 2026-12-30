/**
 * A world's media library (G6; G0b M26; G0d D22b, D14a; G0e API-21). An asset is an artifact of kind `media` in the
 * world's layer (fields: name, kind, use, type, size), made and renamed through authoring like any other; its bytes
 * are in object storage under `worlds/{world}/{asset}` and never change. What authoring doesn't hold is the upload's
 * state: an asset is pending from the ticket until its object is checked, then ready (`MediaRepository`). Things
 * refer to an asset by a link (D14a): an item's picture is its link of kind "image". Only the world's GM changes it.
 */
import type { ArtifactId, MediaFields, UserId } from "@wanderlust/domain";
import { conflict, notFound, refused } from "./errors.ts";
import { mediaKey, type ObjectStore } from "./objects.ts";
import type { AuthoringRepository, FoldedArtifact } from "./authoring.ts";
import type { AuthoringScope, WorldScope, Scope } from "./scope.ts";

export type MediaKind = MediaFields["kind"];
export type MediaUse = MediaFields["use"];

/** An upload's state, kept beside the artifact. */
export type MediaState = {
  id: ArtifactId; status: "pending" | "ready"; createdBy: UserId; createdByName: string | null; createdAt: string;
  /** The file's exact name when it came in (an upload's, or the frozen app's file: G6 decision 7); kept here, since a
   *  file name may hold a UUID and fields never do (D14a). */
  originalName: string | null;
};

export interface MediaRepository {
  /** Records a pending upload for an asset just made (the world's GM). */
  pending(scope: WorldScope, id: ArtifactId, originalName: string | null): Promise<MediaState>;
  /** Marks it ready (the world's GM). */
  ready(scope: WorldScope, id: ArtifactId): Promise<MediaState>;
  /** The states of the world's assets, by id (any scope that sees the world). */
  states(scope: Scope): Promise<Map<ArtifactId, MediaState>>;
  /** Forgets an asset's state (the world's GM). */
  forget(scope: WorldScope, id: ArtifactId): Promise<void>;
}

/** An asset as the API shows it: its artifact's fields and its upload's state. */
export type MediaRecord = MediaFields & MediaState & { worldId: string };
type Authoring = Pick<AuthoringRepository, "create" | "revise" | "remove" | "get" | "list">;

const record = (scope: Scope, a: FoldedArtifact<"media">, st: MediaState): MediaRecord => ({ ...(a.fields as MediaFields), ...st, worldId: scope.worldId });

/** Seconds an upload ticket and a viewing link last (g6-tasks.md decision 2). */
export const UPLOAD_SECONDS = 600;
export const VIEW_SECONDS = 3600;
export const STALE_UPLOAD_MS = 24 * 3600 * 1000;

/** Makes a pending asset for an upload about to happen. */
export async function beginUpload(authoring: Authoring, media: MediaRepository, scope: WorldScope, fields: MediaFields, originalName: string | null = null): Promise<MediaRecord> {
  const a = await authoring.create(scope, { kind: "media", fields: { ...fields, name: displayName(fields.name) } });
  return record(scope, a, await media.pending(scope, a.id, originalName));
}

const UUIDS = /([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
/** An asset's name as shown: a file name's UUIDs shortened to their first part ("017c2de6.png"), since fields never
 *  hold an identity (D14a) and a UUID in a name reads as noise anyway. */
export const displayName = (name: string) => name.replace(UUIDS, "$1");

/** The world's ready assets, by name, filtered by kind and use. */
export async function listMedia(authoring: Authoring, media: MediaRepository, scope: Scope, f: { kind?: MediaKind; use?: MediaUse } = {}): Promise<MediaRecord[]> {
  const [all, states] = await Promise.all([authoring.list(scope as WorldScope, "media"), media.states(scope)]);
  return all.flatMap((a) => { const st = states.get(a.id); return st?.status === "ready" ? [record(scope, a, st)] : []; })
    .filter((m) => (!f.kind || m.kind === f.kind) && (!f.use || m.use === f.use))
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

/** One asset (pending ones only for the world's GM, who began it); undefined if the scope doesn't see it. */
export async function getMedia(authoring: Authoring, media: MediaRepository, scope: Scope, id: ArtifactId, pendingToo = false): Promise<MediaRecord | undefined> {
  const a = await authoring.get(scope as WorldScope, "media", id);
  const st = a && (await media.states(scope)).get(id);
  return a && st && (st.status === "ready" || pendingToo) ? record(scope, a, st) : undefined;
}

/** Registers an upload: its object must be there, with the size and type the ticket was for. */
export async function registerUpload(authoring: Authoring, media: MediaRepository, objects: ObjectStore, scope: WorldScope, id: ArtifactId): Promise<MediaRecord> {
  const m = await getMedia(authoring, media, scope, id, true);
  if (!m) throw notFound();
  if (m.status === "ready") return m;
  const o = await objects.head(mediaKey(scope.worldId, id));
  if (!o) throw refused("not-uploaded", "The file hasn't arrived yet.");
  if (o.bytes !== m.bytes || o.contentType !== m.contentType) {
    await objects.remove(mediaKey(scope.worldId, id));
    throw refused("mismatch", "The file that arrived isn't the one the upload was for.");
  }
  return { ...m, ...(await media.ready(scope, id)) };
}

/** A new name or use; the bytes never change. */
export async function changeMedia(authoring: Authoring, media: MediaRepository, scope: WorldScope, id: ArtifactId, change: { name?: string; use?: MediaUse }) {
  const a = await authoring.get(scope, "media", id);
  if (!a || !(await getMedia(authoring, media, scope, id))) throw notFound();
  const fields = Object.fromEntries(Object.entries({ ...change, name: change.name === undefined ? undefined : displayName(change.name) }).filter(([, v]) => v !== undefined));
  const changed = await authoring.revise(scope, "media", id, a.base, { fields });
  return record(scope, changed, (await media.states(scope)).get(id)!);
}

/** What uses each asset, by asset id: items whose picture it is (their "image" link), levels whose map it is, tiles, sounds, and what the world holds. */
export async function usersByAsset(authoring: Pick<AuthoringRepository, "list">, scope: AuthoringScope) {
  const by = new Map<string, { kind: string; id: string; name: string }[]>();
  const add = (to: string, user: { kind: string; id: string; name: string }) => by.set(to, [...(by.get(to) ?? []), user]);
  const levels = await authoring.list(scope, "level"); // F4a: a level's map image
  const levelName = new Map(levels.map((v) => [v.id as string, String(v.fields.name)]));
  for (const i of await authoring.list(scope, "item")) for (const l of i.links) if (l.kind === "image") add(l.to, { kind: "item", id: i.id, name: String(i.fields.name) });
  for (const v of levels) for (const l of v.links) if (l.kind === "map") add(l.to, { kind: "level", id: v.id, name: String(v.fields.name) });
  for (const x of await authoring.list(scope, "tile")) { // F4c: a tile's image, named by its level
    const on = levelName.get(x.links.find((l) => l.kind === "level")?.to as string) ?? "a level";
    for (const l of x.links) if (l.kind === "image") add(l.to, { kind: "tile", id: x.id, name: `a tile on ${on}` });
  }
  for (const x of await authoring.list(scope, "sound")) { // F4d: a sound's audio, an ambient sound's clips
    const on = levelName.get(x.links.find((l) => l.kind === "level")?.to as string) ?? "a level";
    const name = String((x.fields as Record<string, unknown>).name || ((x.fields as Record<string, unknown>).ambient ? "an ambient sound" : "a sound"));
    for (const l of x.links) if (l.kind === "audio" || l.kind === "clip") add(l.to, { kind: "sound", id: x.id, name: `${name} on ${on}` });
  }
  for (const t of await authoring.list(scope, "thing")) for (const l of t.links) add(l.to, { kind: "thing", id: t.id, name: String(t.fields.name) }); // what's in a Media field
  return by;
}

/** What uses one asset (see usersByAsset). */
export async function usersOf(authoring: Pick<AuthoringRepository, "list">, scope: AuthoringScope, id: string) {
  return (await usersByAsset(authoring, scope)).get(id) ?? [];
}

/** Removes an asset nothing uses: its artifact (a tombstone), its state, its object. */
export async function removeMedia(authoring: Authoring, media: MediaRepository, objects: ObjectStore, scope: WorldScope, id: ArtifactId, pendingToo = false) {
  const a = await authoring.get(scope, "media", id);
  if (!a || !(await getMedia(authoring, media, scope, id, pendingToo))) throw notFound();
  const users = await usersOf(authoring, scope, id);
  if (users.length) throw Object.assign(conflict("It's still used."), { details: { usedBy: users } });
  await authoring.remove(scope, "media", id, a.base);
  await media.forget(scope, id);
  await objects.remove(mediaKey(scope.worldId, id));
}

/** Clears the world's uploads never registered (begun over a day ago). */
export async function clearStale(authoring: Authoring, media: MediaRepository, objects: ObjectStore, scope: WorldScope, now = Date.now()) {
  const before = new Date(now - STALE_UPLOAD_MS).toISOString();
  for (const st of (await media.states(scope)).values()) {
    if (st.status === "pending" && st.createdAt < before) await removeMedia(authoring, media, objects, scope, st.id, true);
  }
}
