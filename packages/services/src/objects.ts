/**
 * Object storage for media (G6; G0e API-21): one private bucket, reached only through signed URLs. The interface is
 * the API's; `s3Objects` (apps/api) speaks S3 to Tigris in production and RustFS locally, and `memoryObjects` serves
 * the tests. Keys are `worlds/{worldId}/{assetId}`, never a file's own name.
 */
export type ObjectInfo = { bytes: number; contentType: string };

export interface ObjectStore {
  /** A URL the browser PUTs one file to, with the headers it must send, valid for `seconds`. */
  uploadUrl(key: string, contentType: string, bytes: number, seconds: number): Promise<{ url: string; headers: Record<string, string> }>;
  /** A URL to view or download it, valid for `seconds`. */
  viewUrl(key: string, seconds: number): Promise<string>;
  /** What's stored at `key`, or null if nothing is. */
  head(key: string): Promise<ObjectInfo | null>;
  /** Stores bytes directly (the copy of the old media; tests). */
  put(key: string, bytes: Uint8Array, contentType: string): Promise<void>;
  remove(key: string): Promise<void>;
}

/** Where a sound that a system comes with is: by itself, as a system started from another has the same one. */
export const soundKey = (soundId: string) => `systems/sounds/${soundId}`;
export const mediaKey = (worldId: string, assetId: string) => `worlds/${worldId}/${assetId}`;

/** In memory, for tests: an upload URL is "uploaded to" with `upload(url, bytes, type)`; URLs carry an expiry. */
export function memoryObjects(now: () => number = Date.now) {
  const objects = new Map<string, ObjectInfo & { data: Uint8Array }>();
  const url = (verb: string, key: string, seconds: number) => `https://objects.test/${verb}/${key}?expires=${now() + seconds * 1000}`;
  const store: ObjectStore & {
    upload(url: string, data: Uint8Array, contentType: string): void;
    get(url: string): Uint8Array | null;
    keys(): string[];
  } = {
    async uploadUrl(key, contentType, bytes, seconds) {
      return { url: url("put", key, seconds), headers: { "content-type": contentType } };
    },
    async viewUrl(key, seconds) {
      return url("get", key, seconds);
    },
    async head(key) {
      const o = objects.get(key);
      return o ? { bytes: o.bytes, contentType: o.contentType } : null;
    },
    async put(key, data, contentType) {
      objects.set(key, { bytes: data.byteLength, contentType, data });
    },
    async remove(key) {
      objects.delete(key);
    },
    upload(u, data, contentType) {
      const m = u.match(/^https:\/\/objects\.test\/put\/(.+)\?expires=(\d+)$/);
      if (!m || Number(m[2]) < now()) throw new Error("expired or not an upload URL");
      objects.set(m[1], { bytes: data.byteLength, contentType, data });
    },
    get(u) {
      const m = u.match(/^https:\/\/objects\.test\/get\/(.+)\?expires=(\d+)$/);
      return m && Number(m[2]) >= now() ? (objects.get(m[1])?.data ?? null) : null;
    },
    keys: () => [...objects.keys()],
  };
  return store;
}
