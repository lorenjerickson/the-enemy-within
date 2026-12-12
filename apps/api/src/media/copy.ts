/**
 * Copying the frozen app's media into a world's library (G6 task 7): each file in its images folder becomes an asset
 * (named as the old `assets` table names it, its file name kept as `originalName`), its bytes put in object storage
 * and checked like any upload. Then every reference in the old database is checked against what was copied: found,
 * or missing. A second run copies nothing it already has (same original name and size). The report maps old file
 * names to asset ids, for the importer (F8). Nothing in the frozen app is changed.
 */
import { createHash } from "node:crypto";
import { kindOfType, type MediaUse } from "@wanderlust/contracts";
import { beginUpload, listMedia, mediaKey, registerUpload, type AuthoringRepository, type MediaRepository, type ObjectStore, type UsageRepository, type WorldScope } from "@wanderlust/services";

export type OldFile = { name: string; bytes: number; read(): Promise<Uint8Array> };
/** A row of the old `assets` table. */
export type OldAsset = { id: number; name: string; usage: string; url: string };
/** A reference in the old database: where it is, and the file (by name) it points at. */
export type OldReference = { table: string; column: string; row: string; file: string };

export type CopiedFile = { file: string; assetId: string; bytes: number; sha256: string; status: "copied" | "already-copied" | "refused"; note?: string };
export type CheckedReference = OldReference & { found: boolean; assetId: string | null };
export type CopyReport = {
  world: string;
  ranAt: string;
  files: CopiedFile[];
  references: CheckedReference[];
  summary: { files: number; copied: number; alreadyCopied: number; refused: number; references: number; found: number; missing: number; missingFiles: string[] };
};

const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml", mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", mp4: "video/mp4", webm: "video/webm" };
/** The old app's uses, in the library's terms. */
const USES: Record<string, MediaUse> = { background: "background", map: "map", tile: "tile", creature: "portrait", token: "token", ambient: "ambient", item: "other" };
export const fileOf = (url: string) => url.replace(/^.*\/images\//, "");

type Stores = { authoring: AuthoringRepository; media: MediaRepository; usage: UsageRepository };

export async function copyMedia(stores: Stores, objects: ObjectStore, scope: WorldScope, files: OldFile[], oldAssets: OldAsset[], references: OldReference[], now = new Date()): Promise<CopyReport> {
  const named = new Map(oldAssets.map((a) => [fileOf(a.url), a]));
  const have = new Map((await listMedia(stores.authoring, stores.media, scope)).filter((m) => m.originalName).map((m) => [`${m.originalName}|${m.bytes}`, m]));
  const copied: CopiedFile[] = [];
  for (const f of [...files].sort((a, b) => a.name.localeCompare(b.name))) {
    const data = await f.read();
    const sha256 = createHash("sha256").update(data).digest("hex");
    const before = have.get(`${f.name}|${f.bytes}`);
    if (before) {
      copied.push({ file: f.name, assetId: before.id, bytes: f.bytes, sha256, status: "already-copied" });
      continue;
    }
    const contentType = TYPES[f.name.split(".").pop()!.toLowerCase()] ?? "application/octet-stream";
    const kind = kindOfType(contentType);
    if (!kind) {
      copied.push({ file: f.name, assetId: "", bytes: f.bytes, sha256, status: "refused", note: "not a kind of file the library takes" });
      continue;
    }
    const old = named.get(f.name);
    const m = await beginUpload(stores.authoring, stores.media, scope, {
      name: old?.name || f.name, kind, use: USES[old?.usage ?? ""] ?? "other", contentType, bytes: f.bytes,
    }, f.name);
    await objects.put(mediaKey(scope.worldId, m.id), data, contentType);
    await registerUpload(stores.authoring, stores.media, objects, scope, m.id);
    await stores.usage.record(scope, "media-stored", 1, f.bytes);
    copied.push({ file: f.name, assetId: m.id, bytes: f.bytes, sha256, status: "copied" });
  }
  const byFile = new Map(copied.filter((c) => c.assetId).map((c) => [c.file, c.assetId]));
  const checked = references.map((r) => ({ ...r, found: byFile.has(r.file), assetId: byFile.get(r.file) ?? null }));
  const missing = checked.filter((r) => !r.found);
  return {
    world: scope.worldId,
    ranAt: now.toISOString(),
    files: copied,
    references: checked,
    summary: {
      files: copied.length,
      copied: copied.filter((c) => c.status === "copied").length,
      alreadyCopied: copied.filter((c) => c.status === "already-copied").length,
      refused: copied.filter((c) => c.status === "refused").length,
      references: checked.length,
      found: checked.length - missing.length,
      missing: missing.length,
      missingFiles: [...new Set(missing.map((r) => r.file))].sort(),
    },
  };
}
