import { z } from "zod";

/**
 * G6's contracts: a world's media library (G0b M26; G0d D22b; G0e API-21). The browser uploads straight to object
 * storage on a signed URL, then registers the asset; it views one through a signed URL too. Nothing in the bucket is
 * public. An asset's bytes never change: a new picture is a new asset. Zod only.
 */
const Id = z.uuid();
const When = z.iso.datetime();

export const MediaKind = z.enum(["image", "audio", "video"]);
export type MediaKind = z.infer<typeof MediaKind>;

/** What an asset is for (the frozen app's uses, with portrait for characters and creatures). */
export const MediaUse = z.enum(["portrait", "token", "background", "map", "tile", "ambient", "other"]);
export type MediaUse = z.infer<typeof MediaUse>;

/** The file types the library takes, by kind. */
export const MEDIA_TYPES: Record<MediaKind, readonly string[]> = {
  image: ["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"],
  audio: ["audio/mpeg", "audio/ogg", "audio/wav"],
  video: ["video/mp4", "video/webm"],
};
/** The most an upload may be, in bytes, by kind. */
export const MEDIA_LIMITS: Record<MediaKind, number> = { image: 20 * 2 ** 20, audio: 50 * 2 ** 20, video: 500 * 2 ** 20 };
export const kindOfType = (contentType: string): MediaKind | null =>
  (Object.keys(MEDIA_TYPES) as MediaKind[]).find((k) => MEDIA_TYPES[k].includes(contentType)) ?? null;

const Name = z.string().trim().min(1).max(200);

/** POST /worlds/:w/media/uploads (the world's GM): asks for a place to upload one file. */
export const UploadRequest = z.object({
  name: Name,
  contentType: z.string().max(100),
  bytes: z.number().int().positive(),
  use: MediaUse,
}).superRefine((u, c) => {
  const kind = kindOfType(u.contentType);
  if (!kind) c.addIssue({ code: "custom", path: ["contentType"], message: "not-a-media-type" });
  else if (u.bytes > MEDIA_LIMITS[kind]) c.addIssue({ code: "custom", path: ["bytes"], message: "too-large" });
});
export type UploadRequest = z.infer<typeof UploadRequest>;

/** Where to send the file: PUT the bytes to `url` with `headers`, before `expiresAt`; then register `assetId`. */
export const UploadTicket = z.object({ assetId: Id, url: z.url(), headers: z.record(z.string(), z.string()), expiresAt: When });
export type UploadTicket = z.infer<typeof UploadTicket>;

/** POST /worlds/:w/media (the world's GM): the upload is there; make it an asset. Refused if the object is missing
 *  or isn't the size and type the ticket was for. */
export const RegisterMedia = z.object({ assetId: Id });
export type RegisterMedia = z.infer<typeof RegisterMedia>;

/** POST /worlds/:w/media/generate (the world's GM): makes a picture of what's described and adds it to the library. */
export const GenerateMedia = z.object({ description: z.string().trim().min(1).max(4000) }).strict();
export type GenerateMedia = z.infer<typeof GenerateMedia>;

/** Something that uses an asset (an item's image), for refusing a removal and for the card. */
export const MediaUser = z.object({ kind: z.string(), id: Id, name: z.string() });
export type MediaUser = z.infer<typeof MediaUser>;

/** An asset as the library shows it. `url` is a signed link to view it, valid until `urlExpiresAt`. */
export const MediaAsset = z.object({
  id: Id,
  worldId: Id,
  name: z.string(),
  kind: MediaKind,
  use: MediaUse,
  contentType: z.string(),
  bytes: z.number().int().positive(),
  createdBy: z.string().nullable(), // who added it, by name (null: no longer known)
  createdAt: When,
  url: z.url(),
  urlExpiresAt: When,
  usedBy: z.array(MediaUser),
});
export type MediaAsset = z.infer<typeof MediaAsset>;

/** GET /worlds/:w/media?kind=&use= : the world's library, by name. */
export const MediaFilter = z.object({ kind: MediaKind.optional(), use: MediaUse.optional() });
export type MediaFilter = z.infer<typeof MediaFilter>;
export const MediaList = z.object({ assets: z.array(MediaAsset) });
export type MediaList = z.infer<typeof MediaList>;

/** PATCH /worlds/:w/media/:m : a new name or use (the bytes never change). */
export const ChangeMedia = z.object({ name: Name.optional(), use: MediaUse.optional() }).refine((c) => c.name !== undefined || c.use !== undefined, "nothing-to-change");
export type ChangeMedia = z.infer<typeof ChangeMedia>;

/** DELETE /worlds/:w/media/:m : refused while anything uses it (409, with `usedBy` in the error's details). */
export const MediaInUse = z.object({ usedBy: z.array(MediaUser) });
export type MediaInUse = z.infer<typeof MediaInUse>;

/**
 * The sounds a system comes with, for the effects its designer makes: the designer uploads one the same way, and it's the
 * system's once the system is saved with it. Every world on the system can hear them.
 */
export const SystemSound = z.object({ id: Id, name: z.string(), contentType: z.string(), url: z.url() });
export type SystemSound = z.infer<typeof SystemSound>;
export const SystemSounds = z.object({ /** What the system is called. */ system: z.string(), sounds: z.array(SystemSound) });
export type SystemSounds = z.infer<typeof SystemSounds>;

export const G6_ROUTES = {
  /** GET: the sounds the world's system comes with. */
  systemSounds: (w: string) => `/worlds/${w}/media/system`,
  /** GET: a system's own, for its designer. POST an UploadRequest: a place to upload one. */
  sounds: (s: string) => `/systems/${s}/sounds`,
  uploads: (w: string) => `/worlds/${w}/media/uploads`,
  media: (w: string) => `/worlds/${w}/media`,
  generate: (w: string) => `/worlds/${w}/media/generate`,
  asset: (w: string, m: string) => `/worlds/${w}/media/${m}`,
} as const;

/** "2.4 MB", "830 KB", for the cards and refusals. */
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 2 ** 20) return `${Math.round(n / 1024)} KB`;
  if (n < 2 ** 30) return `${(n / 2 ** 20).toFixed(n < 10 * 2 ** 20 ? 1 : 0)} MB`;
  return `${(n / 2 ** 30).toFixed(1)} GB`;
}
