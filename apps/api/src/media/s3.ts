/**
 * The media bucket over S3 (G6): Tigris in production, RustFS locally (docker-compose). One private bucket; the
 * browser gets signed URLs only. On start, the bucket is made if missing and given a CORS rule so the web app can PUT
 * uploads to it directly (API-21).
 */
import {
  CreateBucketCommand, DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, HeadObjectCommand, PutBucketCorsCommand,
  PutObjectCommand, S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { ObjectStore } from "@wanderlust/services";

export type S3Settings = {
  endpoint: string; // where the API reaches it
  publicEndpoint?: string; // where the browser reaches it, if different (signed URLs are made for this one)
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
};

/**
 * S3 settings from the environment, or null when they're not set (the API then has no media library). Reads ours
 * (S3_*, .env.example) or the names `fly storage create` sets for a Tigris bucket (AWS_*, BUCKET_NAME).
 */
export function s3SettingsFromEnv(env = process.env): S3Settings | null {
  const S3_ENDPOINT = env.S3_ENDPOINT ?? env.AWS_ENDPOINT_URL_S3, S3_PUBLIC_ENDPOINT = env.S3_PUBLIC_ENDPOINT;
  const S3_REGION = env.S3_REGION ?? env.AWS_REGION, S3_BUCKET = env.S3_BUCKET ?? env.BUCKET_NAME;
  const S3_ACCESS_KEY_ID = env.S3_ACCESS_KEY_ID ?? env.AWS_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY = env.S3_SECRET_ACCESS_KEY ?? env.AWS_SECRET_ACCESS_KEY;
  if (!S3_ENDPOINT || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) return null;
  return { endpoint: S3_ENDPOINT, publicEndpoint: S3_PUBLIC_ENDPOINT || undefined, region: S3_REGION || "auto", bucket: S3_BUCKET, accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY };
}

const client = (s: S3Settings, endpoint: string) =>
  new S3Client({ endpoint, region: s.region, forcePathStyle: true, requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED", credentials: { accessKeyId: s.accessKeyId, secretAccessKey: s.secretAccessKey } });

/** The bucket as an ObjectStore. `origins`: the web app's addresses, allowed to upload from the browser. */
export async function s3Objects(s: S3Settings, origins: string[]): Promise<ObjectStore> {
  const api = client(s, s.endpoint), signer = client(s, s.publicEndpoint ?? s.endpoint);
  const Bucket = s.bucket;
  try {
    await api.send(new HeadBucketCommand({ Bucket }));
  } catch {
    await api.send(new CreateBucketCommand({ Bucket }));
  }
  if (origins.length) {
    await api.send(new PutBucketCorsCommand({
      Bucket,
      CORSConfiguration: { CORSRules: [{ AllowedOrigins: origins, AllowedMethods: ["PUT", "GET"], AllowedHeaders: ["*"], MaxAgeSeconds: 3600 }] },
    })).catch((e) => console.warn(`media: the bucket's CORS rule wasn't set (${(e as Error).message}); browser uploads may be refused`));
  }
  return {
    async uploadUrl(Key, ContentType, bytes, seconds) {
      const url = await getSignedUrl(signer, new PutObjectCommand({ Bucket, Key, ContentType, ContentLength: bytes }), { expiresIn: seconds });
      return { url, headers: { "content-type": ContentType } };
    },
    viewUrl: (Key, seconds) => getSignedUrl(signer, new GetObjectCommand({ Bucket, Key }), { expiresIn: seconds }),
    async head(Key) {
      try {
        const h = await api.send(new HeadObjectCommand({ Bucket, Key }));
        return { bytes: h.ContentLength ?? 0, contentType: h.ContentType ?? "application/octet-stream" };
      } catch (e) {
        if ((e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404) return null;
        throw e;
      }
    },
    async put(Key, Body, ContentType) {
      await api.send(new PutObjectCommand({ Bucket, Key, Body, ContentType }));
    },
    async remove(Key) {
      await api.send(new DeleteObjectCommand({ Bucket, Key }));
    },
  };
}
