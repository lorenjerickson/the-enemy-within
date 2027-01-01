import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query, Req } from "@nestjs/common";
import { ChangeMedia, GenerateMedia, MediaFilter, RegisterMedia, UploadRequest, kindOfType, type MediaAsset, type MediaList, type SystemSounds, type UploadTicket } from "@wanderlust/contracts";
import type { ArtifactId } from "@wanderlust/domain";
import { soundsOf } from "@wanderlust/engine/system/library";
import {
  UPLOAD_SECONDS, VIEW_SECONDS, beginUpload, changeMedia, clearStale, getMedia, listMedia, invalid, mediaKey, newId, notFound, refused, soundKey,
  registerUpload, conflict, removeMedia, usersByAsset, usersOf, type CampaignScope, type MediaRecord, type ObjectStore, type WorldScope,
} from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { OBJECTS, PICTURES, REPOS, type MakePicture, type Repos } from "./deps.ts";
import { systemOf } from "./system.ts";

/** The sounds a system comes with, each with a link to hear it by. */
const soundsIn = async (objects: ObjectStore, { name, bundle }: { name: string; bundle: object }): Promise<SystemSounds> => ({ system: name, sounds: await Promise.all(soundsOf(bundle).map(async (m) => ({ id: m.id, name: m.name, contentType: m.contentType, url: await objects.viewUrl(soundKey(m.id), VIEW_SECONDS) }))) });

/**
 * The G6 calls (packages/contracts/src/g6.ts; G0e API-21): a world's media library, for its GM. The browser uploads
 * to object storage on a signed URL, then registers the asset; viewing is a signed URL too, so nothing is public.
 * Starting an upload also clears the world's uploads never registered (over a day old). Usage is counted (D22a).
 */
@Controller("worlds/:w/media")
export class MediaController {
  constructor(@Inject(REPOS) private readonly repos: Repos, @Inject(OBJECTS) private readonly store: ObjectStore | null, @Inject(PICTURES) private readonly pictures: MakePicture | null) {}

  private objects(): ObjectStore {
    if (!this.store) throw refused("no-storage", "Media storage isn't set up on this server (see .env.example).");
    return this.store;
  }
  private scope = (req: unknown) => signed(req).scope as WorldScope;

  /** What uses each asset: items' pictures, levels' maps, tiles. */
  private users = (s: WorldScope) => usersByAsset(this.repos.authoring, s);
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

  /** A picture made from its description, added to the library like an upload; it's named by the description. */
  @Post("generate")
  @Needs({ changes: true })
  async generate(@Req() req: unknown, @Body() body: unknown): Promise<MediaAsset> {
    const { description } = GenerateMedia.parse(body), s = this.scope(req), objects = this.objects();
    if (!this.pictures) throw refused("no-generator", "Generating pictures isn't set up on this server (OPENAI_API_KEY in .env.example).");
    const { bytes, contentType } = await this.pictures(description);
    const name = description.length > 60 ? description.slice(0, 60).replace(/\s+\S*$/, "") + "…" : description;
    const m = await beginUpload(this.repos.authoring, this.repos.media, s, { name, kind: "image", use: "other", contentType, bytes: bytes.byteLength });
    await objects.put(mediaKey(s.worldId, m.id), bytes, contentType);
    const made = await registerUpload(this.repos.authoring, this.repos.media, objects, s, m.id);
    await this.repos.usage.record(s, "media-stored", 1, made.bytes);
    return this.view(s, made, []);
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

  /** The sounds the world's system comes with: they're there for its effects, and aren't the world's to change. */
  @Get("system")
  async fromSystem(@Req() req: unknown): Promise<SystemSounds> {
    return soundsIn(this.objects(), await systemOf(this.repos, this.scope(req)));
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
    const s = this.scope(req);
    // One that only a campaign has in its own copy of the world is used too.
    for (const { id: campaignId } of await this.repos.scopes.campaigns(s)) {
      const usedBy = await usersOf(this.repos.authoring, (await this.repos.scopes.prove(s.userId, { worldId: s.worldId, campaignId }, "gm")) as CampaignScope, id);
      if (usedBy.length) throw Object.assign(conflict("It's still used."), { details: { usedBy } });
    }
    await removeMedia(this.repos.authoring, this.repos.media, this.objects(), s, id as ArtifactId);
  }
}

/** A system's own sounds, for its designer. One that's uploaded is the system's once the system is saved with it (diagram.ts, `library`). */
@Controller("systems/:id/sounds")
@Needs({ roles: ["designer"] })
export class SystemSoundsController {
  constructor(@Inject(REPOS) private readonly repos: Repos, @Inject(OBJECTS) private readonly store: ObjectStore | null) {}
  private objects(): ObjectStore {
    if (!this.store) throw refused("no-storage", "Media storage isn't set up on this server (see .env.example).");
    return this.store;
  }
  private async own(req: unknown, id: string) {
    const s = await this.repos.systems.byId(signed(req).account.id, id);
    if (!s) throw notFound("There's no such system among yours.");
    return s;
  }
  @Get()
  async list(@Req() req: unknown, @Param("id") id: string): Promise<SystemSounds> {
    return soundsIn(this.objects(), await this.own(req, id));
  }
  @Post()
  @Needs({ roles: ["designer"], changes: true })
  async upload(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<UploadTicket> {
    const u = UploadRequest.parse(body), objects = this.objects();
    await this.own(req, id);
    if (kindOfType(u.contentType) !== "audio") throw invalid(`${u.name} isn't a sound.`);
    const assetId = newId(), { url, headers } = await objects.uploadUrl(soundKey(assetId), u.contentType, u.bytes, UPLOAD_SECONDS);
    return { assetId, url, headers, expiresAt: new Date(Date.now() + UPLOAD_SECONDS * 1000).toISOString() };
  }
}

export const G6_CONTROLLERS = [MediaController, SystemSoundsController];
