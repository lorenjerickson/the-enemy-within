import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query, Req } from "@nestjs/common";
import { ChangeMedia, MediaFilter, RegisterMedia, UploadRequest, kindOfType, type MediaAsset, type MediaList, type UploadTicket } from "@wanderlust/contracts";
import type { ArtifactId } from "@wanderlust/domain";
import {
  UPLOAD_SECONDS, VIEW_SECONDS, beginUpload, changeMedia, clearStale, getMedia, listMedia, mediaKey, notFound, refused,
  registerUpload, removeMedia, type MediaRecord, type ObjectStore, type WorldScope,
} from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { OBJECTS, REPOS, type Repos } from "./deps.ts";

/**
 * The G6 calls (packages/contracts/src/g6.ts; G0e API-21): a world's media library, for its GM. The browser uploads
 * to object storage on a signed URL, then registers the asset; viewing is a signed URL too, so nothing is public.
 * Starting an upload also clears the world's uploads never registered (over a day old). Usage is counted (D22a).
 */
@Controller("worlds/:w/media")
export class MediaController {
  constructor(@Inject(REPOS) private readonly repos: Repos, @Inject(OBJECTS) private readonly store: ObjectStore | null) {}

  private objects(): ObjectStore {
    if (!this.store) throw refused("no-storage", "Media storage isn't set up on this server (see .env.example).");
    return this.store;
  }
  private scope = (req: unknown) => signed(req).scope as WorldScope;

  /** What uses each asset: items whose picture links to it. */
  private async users(s: WorldScope) {
    const by = new Map<string, MediaAsset["usedBy"]>();
    for (const i of await this.repos.authoring.list(s, "item")) {
      for (const l of i.links) if (l.kind === "image") by.set(l.to, [...(by.get(l.to) ?? []), { kind: "item", id: i.id, name: String(i.fields.name) }]);
    }
    return by;
  }
  private async view(s: WorldScope, m: MediaRecord, usedBy: MediaAsset["usedBy"]): Promise<MediaAsset> {
    const url = await this.objects().viewUrl(mediaKey(s.worldId, m.id), VIEW_SECONDS);
    return {
      id: m.id, worldId: s.worldId, name: m.name, kind: m.kind, use: m.use, contentType: m.contentType, bytes: m.bytes,
      createdBy: m.createdByName, createdAt: m.createdAt, url, urlExpiresAt: new Date(Date.now() + VIEW_SECONDS * 1000).toISOString(), usedBy,
    };
  }

  @Post("uploads")
  @Needs({ changes: true })
  async upload(@Req() req: unknown, @Body() body: unknown): Promise<UploadTicket> {
    const u = UploadRequest.parse(body);
    const s = this.scope(req), objects = this.objects();
    await clearStale(this.repos.authoring, this.repos.media, objects, s);
    const m = await beginUpload(this.repos.authoring, this.repos.media, s, { name: u.name, kind: kindOfType(u.contentType)!, use: u.use, contentType: u.contentType, bytes: u.bytes }, u.name);
    const { url, headers } = await objects.uploadUrl(mediaKey(s.worldId, m.id), u.contentType, u.bytes, UPLOAD_SECONDS);
    return { assetId: m.id, url, headers, expiresAt: new Date(Date.now() + UPLOAD_SECONDS * 1000).toISOString() };
  }

  @Post()
  @Needs({ changes: true })
  async register(@Req() req: unknown, @Body() body: unknown): Promise<MediaAsset> {
    const { assetId } = RegisterMedia.parse(body);
    const s = this.scope(req);
    const before = await getMedia(this.repos.authoring, this.repos.media, s, assetId as ArtifactId, true);
    const m = await registerUpload(this.repos.authoring, this.repos.media, this.objects(), s, assetId as ArtifactId);
    if (before?.status === "pending") await this.repos.usage.record(s, "media-stored", 1, m.bytes);
    return this.view(s, m, []);
  }

  @Get()
  async list(@Req() req: unknown, @Query() query: Record<string, string>): Promise<MediaList> {
    const f = MediaFilter.parse(query);
    const s = this.scope(req);
    const [all, users] = await Promise.all([listMedia(this.repos.authoring, this.repos.media, s, f), this.users(s)]);
    const assets = await Promise.all(all.map((m) => this.view(s, m, users.get(m.id) ?? [])));
    if (assets.length) await this.repos.usage.record(s, "media-viewed", assets.length, assets.reduce((n, a) => n + a.bytes, 0));
    return { assets };
  }

  @Get(":m")
  async get(@Req() req: unknown, @Param("m") id: string): Promise<MediaAsset> {
    const s = this.scope(req);
    const m = await getMedia(this.repos.authoring, this.repos.media, s, id as ArtifactId);
    if (!m) throw notFound();
    await this.repos.usage.record(s, "media-viewed", 1, m.bytes);
    return this.view(s, m, (await this.users(s)).get(m.id) ?? []);
  }

  @Patch(":m")
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Param("m") id: string, @Body() body: unknown): Promise<MediaAsset> {
    const c = ChangeMedia.parse(body);
    const s = this.scope(req);
    const m = await changeMedia(this.repos.authoring, this.repos.media, s, id as ArtifactId, c);
    return this.view(s, m, (await this.users(s)).get(m.id) ?? []);
  }

  @Delete(":m")
  @HttpCode(204)
  @Needs({ changes: true })
  async remove(@Req() req: unknown, @Param("m") id: string) {
    await removeMedia(this.repos.authoring, this.repos.media, this.objects(), this.scope(req), id as ArtifactId);
  }
}

export const G6_CONTROLLERS = [MediaController];
