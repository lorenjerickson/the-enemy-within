import { alphabetical } from "@wanderlust/contracts";
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Put, Req } from "@nestjs/common";
import {
  ChangeMyCharacter, InvitePlayer, MakeCharacter, RollHealth, type HistoryEntry, type OwnFields, type CampaignPlayer, type CampaignPlayers, type EquipSlot, type HealthRoll, type InvitedPlayer,
  type MakeOptions, type MyCampaigns, type MyCharacter, type MyRuns, type MySessions, type MyTavern, type Party, Bringable, BringCharacter, SetAttendance,
} from "@wanderlust/contracts";
import { decide, type Attendance, type RunCommand, type RunEvent } from "@wanderlust/engine/run";
import type { ArtifactId, CampaignId, RunId, UserId } from "@wanderlust/domain";
import { creatureLine } from "@wanderlust/engine/creatureCard";
import { systemOf, type PlayedSystem } from "./system.ts";
import { fromEquipment, put, type Gear } from "@wanderlust/engine/gear";
import {
  invalid, listMedia, mediaKey, notFound, refused, VIEW_SECONDS, type Account, type CampaignPlayerRow, type CampaignScope, type ObjectStore, type PlayerPlace, type RunScope, newId,
} from "@wanderlust/services";
import { PICTURES } from "./f2d.creatures.ts";
import { stateView } from "./runs.views.ts";
import { partyTokenChange } from "./f6b.tokens.ts";
import { campaignWorld, characterView, checkOwn, gearItem, ifMatch, linksOf, materialize, storedOf } from "./f3a.characters.ts";
import { itemView } from "./authoring.routes.ts";
import { fieldsOf as creatureFieldsOf } from "./f2d.creatures.ts";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { MAILER, OBJECTS, REPOS, SETTINGS, type Repos, type Settings } from "./deps.ts";
import { RUN_QUEUE, RunQueue } from "./runs.queue.ts";
import { RunsGateway } from "./runs.gateway.ts";
import { PRESENCE, Presence } from "./presence.ts";
import { campaignInvitationMail } from "./mail/invitation.ts";
import type { Mailer } from "./mail/mailer.ts";

/**
 * F3c1: a campaign's players (docs/spec/f3-tasks.md). The campaign's GM invites someone by email (an account is made for
 * them, as a player, if they have none; one without the player role is given it), sees who's waiting and who joined,
 * and withdraws an invitation not yet accepted. The invited person sees their campaigns across worlds and joins.
 */

const joinLink = (base: string, campaignId: string) => `${base.replace(/\/$/, "")}/join/${campaignId}`;

const playerView = (base: string, campaignId: string, p: CampaignPlayerRow, a: Account | undefined): CampaignPlayer => ({
  userId: p.userId,
  email: a?.email ?? "",
  name: a?.name ?? null,
  status: p.withdrawnAt ? "withdrawn" : p.joinedAt ? "joined" : "waiting",
  invitedAt: p.invitedAt.toISOString(),
  joinedAt: p.joinedAt?.toISOString() ?? null,
  link: joinLink(base, campaignId),
  characterName: null,
  characterId: p.characterId ?? null,
  approved: !!p.characterApprovedAt,
});

@Controller("worlds/:w/campaigns/:c/players")
export class CampaignPlayersController {
  constructor(
    @Inject(REPOS) private readonly repos: Repos,
    @Inject(MAILER) private readonly mailer: Mailer,
    @Inject(SETTINGS) private readonly settings: Settings,
  ) {}
  private scope = (req: unknown) => signed(req).scope as CampaignScope;

  private async view(s: CampaignScope, rows: CampaignPlayerRow[]) {
    const accounts = await Promise.all(rows.map((p) => this.repos.accounts.byId(p.userId)));
    const names = new Map((await this.repos.authoring.list(s, "character")).map((c) => [c.id as string, String(c.fields.name)]));
    return alphabetical(rows.map((p, i) => ({ ...playerView(this.settings.appBaseUrl, s.campaignId, p, accounts[i]), characterName: p.characterId ? names.get(p.characterId) ?? null : null })), (p) => p.name ?? p.email);
  }

  @Get()
  async list(@Req() req: unknown): Promise<CampaignPlayers> {
    const s = this.scope(req);
    return { players: await this.view(s, await this.repos.scopes.campaignPlayers(s)) };
  }

  /** Invites by email: the account first if it's new (with its own invitation, as a player), then the campaign's. */
  @Post()
  @Needs({ changes: true })
  async invite(@Req() req: unknown, @Body() body: unknown): Promise<InvitedPlayer> {
    const s = this.scope(req);
    const me = signed(req).account;
    const { email, name, run } = InvitePlayer.parse(body);
    let account = await this.repos.accounts.byEmail(email);
    let accountInvitation: string | undefined;
    if (account?.removedAt) throw refused("removed", "That account has been removed.");
    if (!account) {
      const inv = await this.repos.accounts.invite(me.id, email, ["player"], name ?? null);
      accountInvitation = inv.id;
      account = await this.repos.accounts.byId(inv.userId);
      if (!account) throw notFound();
    } else if (!account.roles.includes("player")) {
      await this.repos.accounts.grant(account.id, "player");
    }
    await this.repos.scopes.invitePlayer(s, account.id, run ? { runId: run.id as RunId, mode: run.mode } : undefined);
    const [world, campaign] = await Promise.all([this.repos.scopes.world(s), this.repos.scopes.campaign(s)]);
    let sent = false;
    try {
      await this.mailer.send(campaignInvitationMail({
        to: account.email, gmName: me.name ?? me.email, campaignName: campaign.name, worldName: world.name,
        link: joinLink(this.settings.appBaseUrl, s.campaignId),
        ...(run ? { run: { name: (await this.repos.scopes.runs(s)).find((r) => r.id === run.id)?.name ?? "a run", mode: run.mode } } : {}),
      }));
      if (accountInvitation) await this.repos.accounts.markSent(accountInvitation as never);
      sent = true;
    } catch (e) {
      console.warn(`Campaign invitation to ${account.email} not sent: ${e instanceof Error ? e.message : String(e)}`);
    }
    const row = (await this.repos.scopes.campaignPlayers(s)).find((p) => p.userId === account.id)!;
    return { player: (await this.view(s, [row]))[0]!, sent };
  }

  /** Takes back an invitation not yet accepted (refused once they've joined). */
  @Delete(":user")
  @HttpCode(204)
  @Needs({ changes: true })
  async withdraw(@Req() req: unknown, @Param("user") user: string) {
    await this.repos.scopes.withdrawPlayer(this.scope(req), user as UserId);
  }

  /** C1c: the GM approves a player's character, so it can be admitted to a run. */
  @Post(":user/approve")
  @HttpCode(204)
  @Needs({ changes: true })
  async approve(@Req() req: unknown, @Param("user") user: string) {
    await this.repos.scopes.approveCharacter(this.scope(req), user as UserId);
  }
}

@Controller("me/campaigns")
export class MyCampaignsController {
  constructor(@Inject(REPOS) private readonly repos: Repos, @Inject(PRESENCE) private readonly presence: Presence) {}

  /**
   * F6P1 (the old app's waitingSession, for the join prompt and the home page): the runs the player's characters are
   * in whose session is open or under way, earliest opened first.
   */
  @Get("sessions")
  async sessions(@Req() req: unknown): Promise<MySessions> {
    const me = signed(req).account.id;
    const found = await Promise.all((await this.tavern(req)).characters.flatMap((ch) => (ch.run ? [{ ch, run: ch.run }] : [])).map(async ({ ch, run }) => {
      const s = await this.repos.scopes.prove(me, { worldId: ch.worldId as never, campaignId: run.campaignId as never, runId: run.id as never }, "player").catch(() => null);
      if (!s) return null;
      const rs = s as unknown as RunScope;
      const [{ state }, events] = await Promise.all([this.repos.runs.current(rs), this.repos.runs.read(rs)]);
      const st = state as { status: string; session: number; lobby?: { session: number; open: boolean; who: Record<string, { how: string }> } | null };
      if (!st.lobby?.open && st.status !== "in-session") return null;
      const opened = events.filter((r) => r.event.type === "SessionOpened" || r.event.type === "SessionBegun").at(-1)?.recordedAt.getTime() ?? 0;
      return { opened, session: {
        worldId: ch.worldId, campaignId: run.campaignId, runId: run.id, runName: run.name, character: ch.name,
        session: st.status === "in-session" ? st.session : st.lobby!.session, began: st.status === "in-session",
        present: this.presence.present(run.id).includes(me), keptOut: st.lobby?.who[me]?.how === "kept-out",
      } };
    }));
    return { sessions: found.filter((x) => !!x).sort((a, b) => a!.opened - b!.opened).map((x) => x!.session) };
  }

  private async view(user: UserId): Promise<MyCampaigns> {
    const rows = await this.repos.scopes.invitedTo(user);
    const gms = await Promise.all(rows.map((r) => this.repos.accounts.byId(r.gmUserId)));
    return {
      campaigns: rows.map((r, i) => ({
        worldId: r.worldId, worldName: r.worldName, campaignId: r.campaignId, campaignName: r.campaignName,
        gmName: gms[i]?.name ?? gms[i]?.email ?? null, status: r.joinedAt ? "joined" : "waiting",
        invitedAt: r.invitedAt.toISOString(), joinedAt: r.joinedAt?.toISOString() ?? null,
      })),
    };
  }

  /**
   * F6a1a: the signed-in person's Tavern: their characters in every world, each with the run it's in and the campaigns
   * it has played (its loadouts), named as each campaign has it.
   */
  @Get("tavern")
  async tavern(@Req() req: unknown): Promise<MyTavern> {
    const me = signed(req).account.id;
    const [rows, invited] = await Promise.all([this.repos.scopes.myTavern(me), this.repos.scopes.invitedTo(me)]);
    const campaignName = new Map(invited.map((i) => [i.campaignId as string, i.campaignName]));
    const characters = await Promise.all(rows.map(async (t) => {
      const home = t.loadouts.find((l) => l.campaignId === t.campaignId) ?? t.loadouts[0];
      let name = "A character";
      if (home) {
        const at = await this.repos.scopes.prove(me, { worldId: t.worldId, campaignId: home.campaignId }, "player").catch(() => null);
        const f = at ? await this.repos.authoring.get(at, "character", home.artifactId) : null;
        if (f) name = String(f.fields.name);
      }
      return {
        id: t.id as string, name, worldId: t.worldId as string, worldName: t.worldName,
        run: t.runId && t.campaignId ? { id: t.runId as string, name: t.runName ?? "a run", campaignId: t.campaignId as string } : null,
        campaigns: t.loadouts.map((l) => ({ id: l.campaignId as string, name: campaignName.get(l.campaignId) ?? "a campaign" })),
      };
    }));
    return { characters };
  }

  /** The campaigns the signed-in person is invited to or has joined, in any world. */
  @Get()
  list(@Req() req: unknown) {
    return this.view(signed(req).account.id);
  }

  /** Accepts the invitation (again: no change); not found if there's none. Answers the list as it is now. */
  @Post(":c/join")
  async join(@Req() req: unknown, @Param("c") c: string) {
    const me = signed(req).account.id;
    await this.repos.scopes.joinCampaign(me, c as CampaignId);
    return this.view(me);
  }
}

const healthOf = (system: PlayedSystem, p: PlayerPlace): HealthRoll | null =>
  p.healthDice && p.healthRolls ? { dice: p.healthDice, rolls: p.healthRolls, total: system.healthTotal(p.healthDice, p.healthRolls) } : null;

/**
 * F3c2a: a joined player making their character in the campaign (docs/spec/f3-tasks.md). They choose from the creatures
 * the GM marked "Players can start as this", a profession (its first rank, whose starting items go in its gear), and
 * the world's images; they press Roll for health (rolled here when pressed, kept, never rerolled); then they make it.
 */
@Controller("worlds/:w/campaigns/:c/my-character")
@Needs({ as: "player" })
export class MyCharacterController {
  constructor(@Inject(REPOS) private readonly repos: Repos, @Inject(OBJECTS) private readonly objects: ObjectStore | null) {}
  private scope = (req: unknown) => signed(req).scope as CampaignScope;

  private async playable(s: CampaignScope) {
    const items = new Set((await this.repos.authoring.list(s, "item")).map((i) => i.id as string));
    return (await this.repos.authoring.list(s, "creature")).filter((c) => c.fields.playable === true)
      .map((c) => ({ id: c.id, fields: creatureFieldsOf(c.fields, c.links, items) }));
  }

  @Get("options")
  async options(@Req() req: unknown): Promise<MakeOptions> {
    const s = this.scope(req);
    const [campaign, creatures, professions, ranks, items, images] = await Promise.all([
      this.repos.scopes.campaign(s), this.playable(s), this.repos.authoring.list(s, "profession"), this.repos.authoring.list(s, "rank"),
      this.repos.authoring.list(s, "item"), listMedia(this.repos.authoring, this.repos.media, s, { kind: "image" }),
    ]);
    const itemName = new Map(items.map((i) => [i.id as string, String(i.fields.name)]));
    const url = async (id: string) => (this.objects ? await this.objects.viewUrl(mediaKey(s.worldId, id), VIEW_SECONDS).catch(() => null) : null);
    return {
      campaignName: campaign.name,
      creatures: creatures.map((c) => ({
        id: c.id, name: c.fields.name, card: creatureLine(c.fields), description: c.fields.description, health: c.fields.health,
        image: c.fields.image, tokenOverhead: c.fields.tokenOverhead, tokenSide: c.fields.tokenSide,
      })),
      professions: professions.map((p) => {
        const first = ranks.find((r) => r.links.some((l) => l.kind === "profession" && l.to === p.id) && !r.links.some((l) => l.kind === "follows"));
        return {
          id: p.id, name: String(p.fields.name), description: String(p.fields.description ?? ""),
          firstRank: first ? { id: first.id, name: String(first.fields.name), startsWith: first.links.filter((l) => l.kind === "starts-with").map((l) => itemName.get(l.to) ?? "").filter(Boolean) } : null,
        };
      }),
      images: await Promise.all(images.map(async (m) => ({ id: m.id, name: m.name, url: await url(m.id) }))),
      rollsHealth: (await systemOf(this.repos, s)).rollsHealth(),
    };
  }

  private async mine(s: CampaignScope): Promise<MyCharacter> {
    const [place, campaign] = await Promise.all([this.repos.scopes.myPlace(s), this.repos.scopes.campaign(s)]);
    const f = place.characterId ? await this.repos.authoring.get(s, "character", place.characterId) : undefined;
    const health = healthOf(await systemOf(this.repos, s), place);
    const history: HistoryEntry[] = [
      { at: place.invitedAt, text: `Invited to ${campaign.name}` },
      ...(place.joinedAt ? [{ at: place.joinedAt, text: `Joined ${campaign.name}` }] : []),
      ...(place.healthRolledAt && health ? [{ at: place.healthRolledAt, text: `Rolled ${health.total} health on ${health.dice}` }] : []),
      ...(place.characterMadeAt && f ? [{ at: place.characterMadeAt, text: `Made for ${campaign.name}` }] : []),
    ].map((e) => ({ at: new Date(e.at).toISOString(), text: e.text }));
    return {
      health, history,
      character: f ? characterView(f, await campaignWorld(this.repos, s)) : null,
      items: f ? (await this.repos.authoring.list(s, "item")).map(itemView) : [],
      stash: await this.stashOf(s, place.stash),
      approved: !!place.characterApprovedAt,
    };
  }

  /** The Tavern stash with each item's name (one the campaign no longer has says so). */
  private async stashOf(s: CampaignScope, stash: Record<string, number>) {
    const names = new Map((await this.repos.authoring.list(s, "item")).map((i) => [i.id as string, String(i.fields.name)]));
    return Object.entries(stash).map(([item, count]) => ({ item, name: names.get(item) ?? "An item no longer here", count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /** F3c2b: the player changes what's theirs on their character: name, description, background, artwork, gear. */
  @Patch()
  async change(@Req() req: unknown, @Body() body: unknown): Promise<MyCharacter> {
    const s = this.scope(req);
    const m = ChangeMyCharacter.parse(body);
    const place = await this.repos.scopes.myPlace(s);
    const f = place.characterId ? await this.repos.authoring.get(s, "character", place.characterId) : undefined;
    if (!f) throw notFound("You haven't made your character in this campaign yet.");
    const view = characterView(f, await campaignWorld(this.repos, s));
    const was = view.fields;
    const posted: Partial<Record<keyof OwnFields, unknown>> = {};
    for (const k of ["description", "background", "image", "tokenOverhead", "tokenSide", "gear"] as const) {
      if (m[k] === undefined) continue;
      posted[k] = typeof m[k] === "string" && k !== "image" && k !== "tokenOverhead" && k !== "tokenSide" ? (m[k] as string).trim() || null : m[k];
    }
    const own = Object.fromEntries(Object.entries({ ...was.own, ...posted }).filter(([, v]) => v !== null && v !== undefined)) as OwnFields;
    // A player moves, splits and takes out what their character has; they don't add to it (the GM does that).
    // What they take out goes to their Tavern stash; what they add must come from it.
    const stash = { ...place.stash };
    let stashed = false;
    if (posted.gear !== undefined) {
      const now = counts(view.gear), next = counts((own.gear ?? fromEquipment(view.sheet.equipment)) as Gear);
      for (const item of new Set([...now.keys(), ...next.keys()])) {
        const d = (next.get(item) ?? 0) - (now.get(item) ?? 0);
        if (d === 0) continue;
        if (d > (stash[item] ?? 0)) throw invalid("Your character can only carry what it has or what's in your Tavern stash: ask your GM for anything new.");
        stash[item] = (stash[item] ?? 0) - d;
        stashed = true;
      }
    }
    for (const [item, n] of Object.entries(m.drop ?? {})) {
      if ((stash[item] ?? 0) < n) throw invalid("Your Tavern stash doesn't have that many.");
      stash[item] = stash[item]! - n;
      stashed = true;
    }
    const settled = await checkOwn(this.repos, s, was.creature, was.rank, own, was.own);
    const fields = { ...(m.name ? { name: m.name } : {}), ...storedOf(settled, Object.keys(posted)) };
    await this.repos.scopes.changePlayerCharacter(s, f.id, ifMatch(req), { fields: fields as never, links: linksOf(was.creature, was.rank, settled) as never, ...(stashed ? { stash } : {}) });
    return this.mine(s);
  }

  @Get()
  get(@Req() req: unknown) {
    return this.mine(this.scope(req));
  }

  /** The player pressed Roll: the chosen creature's health dice, rolled now, once. */
  @Post("roll")
  async roll(@Req() req: unknown, @Body() body: unknown): Promise<MyCharacter> {
    const s = this.scope(req);
    const { creature } = RollHealth.parse(body);
    const c = (await this.playable(s)).find((x) => x.id === creature);
    if (!c) throw invalid("Choose one of the creatures you can start as.");
    const system = await systemOf(this.repos, s);
    if (!system.rollsHealth()) throw invalid("This world's system has no health roll.");
    const rolled = system.rollHealth(c.fields.health);
    await this.repos.scopes.recordHealthRoll(s, c.fields.health, rolled.dice.map((d) => d.value));
    return this.mine(s);
  }

  @Post()
  async make(@Req() req: unknown, @Body() body: unknown): Promise<MyCharacter> {
    const s = this.scope(req);
    const m = MakeCharacter.parse(body);
    const place = await this.repos.scopes.myPlace(s);
    const sheet = await this.sheetOf(s, m, place.healthDice && place.healthRolls ? { dice: place.healthDice } : null);
    await this.repos.scopes.createPlayerCharacter(s, { ...sheet, unrolled: !(await systemOf(this.repos, s)).rollsHealth() });
    return this.mine(s);
  }

  /**
   * F6a1b: the player's Tavern characters in this world they can bring here (not in a run): each with what it keeps of
   * its sheet in this campaign (its creature and profession only if this campaign has them), or its loadout here if it
   * has played this campaign before.
   */
  @Get("bring")
  async bringable(@Req() req: unknown): Promise<Bringable> {
    const s = this.scope(req);
    const [tavern, playable, w] = await Promise.all([this.repos.scopes.myTavern(s.userId), this.playable(s), campaignWorld(this.repos, s)]);
    const out: Bringable["characters"] = [];
    for (const t of tavern.filter((x) => x.worldId === s.worldId && !x.runId)) {
      const back = t.loadouts.some((l) => l.campaignId === s.campaignId);
      const sheet = await this.oldSheet(s, t.loadouts[0]!);
      if (!sheet) continue;
      const creature = playable.some((c) => c.id === sheet.creature) ? sheet.creature : null;
      const rank = sheet.rank ? w.ranks.find((r) => r.id === sheet.rank) : undefined;
      const profession = (rank?.links.find((l) => l.kind === "profession")?.to as string | undefined) ?? null;
      out.push({ id: t.id, name: sheet.name, back, creature, profession: profession && w.professions.some((p) => p.id === profession) ? profession : null });
    }
    return { characters: out };
  }

  /** F6a1b: brings a Tavern character here (decision 6): its loadout back, or its sheet without the old campaign's own content. */
  @Post("bring")
  async bring(@Req() req: unknown, @Body() body: unknown): Promise<MyCharacter> {
    const s = this.scope(req);
    const b = BringCharacter.parse(body);
    const t = (await this.repos.scopes.myTavern(s.userId)).find((x) => x.id === b.character && x.worldId === s.worldId);
    if (!t) throw notFound();
    if (t.loadouts.some((l) => l.campaignId === s.campaignId)) {
      await this.repos.scopes.bringCharacter(s, t.id, null);
      return this.mine(s);
    }
    const sheet = await this.oldSheet(s, t.loadouts[0]!);
    if (!sheet) throw notFound();
    const health = await this.repos.scopes.tavernHealth(s, t.id);
    const images = new Set((await listMedia(this.repos.authoring, this.repos.media, s, { kind: "image" })).map((i) => i.id as string));
    const img = (v: unknown) => (typeof v === "string" && images.has(v) ? v : null);
    const m = MakeCharacter.parse({
      name: sheet.name, creature: b.creature, profession: b.profession,
      description: String(sheet.own.description ?? ""), background: String(sheet.own.background ?? ""),
      image: img(sheet.own.image), tokenOverhead: img(sheet.own.tokenOverhead), tokenSide: img(sheet.own.tokenSide),
    });
    await this.repos.scopes.bringCharacter(s, t.id, await this.sheetOf(s, m, health?.dice ? health : null));
    return this.mine(s);
  }

  /** A Tavern character's sheet in the campaign it was made in (read as its player there). */
  private async oldSheet(s: CampaignScope, l: { campaignId: CampaignId; artifactId: ArtifactId }) {
    const at = await this.repos.scopes.prove(s.userId, { worldId: s.worldId, campaignId: l.campaignId }, "player").catch(() => null);
    const f = at ? await this.repos.authoring.get(at, "character", l.artifactId) : null;
    if (!f) return null;
    const fields = f.fields as Record<string, unknown>;
    const to = (kind: string) => (f.links.find((k) => k.kind === kind)?.to as string | undefined) ?? null;
    const own: Record<string, unknown> = { ...fields, image: to(PICTURES.image), tokenOverhead: to(PICTURES.tokenOverhead), tokenSide: to(PICTURES.tokenSide) };
    return { name: String(fields.name), creature: to("creature"), rank: to("rank"), own };
  }

  /** The sheet a player makes (F3c2a): checked against this campaign's content, with its first rank's starting gear. */
  private async sheetOf(s: CampaignScope, m: MakeCharacter, health: { dice: string } | null) {
    const c = (await this.playable(s)).find((x) => x.id === m.creature);
    const problems: string[] = [];
    if (!c) problems.push("Choose one of the creatures you can start as.");
    if (!health && (await systemOf(this.repos, s)).rollsHealth()) problems.push("Roll your health first.");
    else if (c && health && health.dice !== c.fields.health) problems.push(`You rolled health for ${health.dice}; choose a creature with those dice.`);
    const w = await campaignWorld(this.repos, s);
    let rank: string | null = null;
    let gear: Gear | null = null;
    if (m.profession) {
      if (!w.professions.some((p) => p.id === m.profession)) problems.push("There's no such profession here.");
      const first = w.ranks.find((r) => r.links.some((l) => l.kind === "profession" && l.to === m.profession) && !r.links.some((l) => l.kind === "follows"));
      rank = first?.id ?? null;
      const starts = first?.links.filter((l) => l.kind === "starts-with").map((l) => l.to as string) ?? [];
      if (c && starts.length) gear = startingGear(await systemOf(this.repos, s), c.fields.equipment, w.items.map((i) => gearItem({ id: i.id, fields: i.fields as Record<string, unknown> })), starts);
    }
    const images = new Set((await listMedia(this.repos.authoring, this.repos.media, s, { kind: "image" })).map((i) => i.id as string));
    for (const [k, words] of [["image", "portrait"], ["tokenOverhead", "overhead token"], ["tokenSide", "side-on token"]] as const) {
      if (m[k] && !images.has(m[k]!)) problems.push(`The ${words} isn't an image in the world's media.`);
    }
    if (problems.length || !c) throw invalid(problems.join(" "));
    const own = {
      ...(m.description.trim() ? { description: m.description.trim() } : {}),
      ...(m.background.trim() ? { background: m.background.trim() } : {}),
      ...(m.image ? { image: m.image } : {}), ...(m.tokenOverhead ? { tokenOverhead: m.tokenOverhead } : {}), ...(m.tokenSide ? { tokenSide: m.tokenSide } : {}),
      ...(gear ? { gear } : {}),
    };
    const full = materialize(c.fields as never, own as never); // C1a rework: copied from the creature once
    return { fields: { name: m.name, ...storedOf(full, Object.keys(full)) } as never, links: linksOf(c.id, rank, full) as never };
  }
}

/** How many of each item a gear holds, inside containers too. */
function counts(g: Gear): Map<string, number> {
  const out = new Map<string, number>();
  const add = (st: { item: string; count: number; contents: unknown[] } | null | undefined) => {
    if (!st) return;
    out.set(st.item, (out.get(st.item) ?? 0) + st.count);
    for (const c of st.contents as (typeof st)[]) add(c);
  };
  for (const st of Object.values(g)) add(st as never);
  return out;
}

/** The creature's equipment, with each starting item put where it fits: an empty slot first, else a container with room. */
function startingGear(system: PlayedSystem, equipment: Partial<Record<EquipSlot, string | null>>, items: ReturnType<typeof gearItem>[], starts: string[]): Gear {
  let g = fromEquipment(equipment);
  const slots = Object.keys(equipment) as EquipSlot[];
  for (const id of starts) {
    const one = { item: id, count: 1, contents: [] };
    const places = [
      ...slots.map((slot) => ({ slot })),
      ...slots.filter((slot) => g[slot]).map((slot) => ({ slot, into: [] as number[] })),
    ];
    const at = places.find((t) => !system.whyNot(g, slots, items, id, 1, t));
    if (at) g = put(g, items, one, at);
  }
  return g;
}

/** F6a1: the run's party: its players' characters, first joined first, with each player's name. */
export async function partyOf(repos: Repos, s: RunScope, presence?: Presence): Promise<Party> {
  const rows = await repos.scopes.runPlayers(s);
  // A player's character is the campaign's (made after the run's version, maybe), read there as whoever asks.
  const at = await repos.scopes.prove(s.userId, { worldId: s.worldId, campaignId: s.campaignId }, s.as);
  const members = await Promise.all(rows.map(async (r) => {
    const [a, c] = await Promise.all([repos.accounts.byId(r.userId), repos.authoring.get(at, "character", r.characterId)]);
    return { userId: r.userId, player: a?.name ?? a?.email ?? "A player", character: { id: r.characterId as string, name: String(c?.fields.name ?? "Their character") }, joinedAt: r.joinedAt.toISOString() };
  }));
  // F6a2: the session's lobby (or who's attending the session being played), for its players too.
  const { state } = await repos.runs.current(s);
  const lobby = stateView(state as never).lobby ?? null;
  const out = new Set((lobby?.who ?? []).filter((x) => x.how === "kept-out").map((x) => x.userId));
  const present = (presence?.present(s.runId) ?? []).filter((u) => !out.has(u) && members.some((m) => m.userId === u));
  return { members, lobby, present };
}

/** F6P1: whether the GM kept this player out of the session (the old app: "The GM has left you out of this session."). */
export async function keptOut(repos: Repos, s: RunScope): Promise<boolean> {
  const { state } = await repos.runs.current(s);
  return (state as { lobby?: { who: Record<string, { how: string }> } | null }).lobby?.who[s.userId]?.how === "kept-out";
}

/** F6a1: run events the API decided, appended in the run's queue and sent to its screens. */
export async function recordInRun(repos: Repos, queue: RunQueue, gateway: RunsGateway, s: RunScope, event: RunEvent | RunEvent[]) {
  const events = Array.isArray(event) ? event : [event];
  const appended = await queue.run(s.runId, s.userId, events[0]!.type, () =>
    repos.runs.append(s, { idempotencyKey: newId(), decide: () => ({ ok: true, events }) }));
  await gateway.published(s, appended);
}

/**
 * F6a1: a player's character joins a run of the campaign, or leaves it (docs/spec/f6-tasks.md). One run at a time; not
 * an ended run; not while a session is being played. The run's log records it.
 */
@Controller("worlds/:w/campaigns/:c/my-character")
@Needs({ as: "player" })
export class MyRunsController {
  constructor(
    @Inject(REPOS) private readonly repos: Repos,
    @Inject(RUN_QUEUE) private readonly queue: RunQueue,
    @Inject(RunsGateway) private readonly gateway: RunsGateway,
  ) {}
  private scope = (req: unknown) => signed(req).scope as CampaignScope;
  private async character(s: CampaignScope, place: PlayerPlace) {
    if (!place.characterId) return null;
    const c = await this.repos.authoring.get(s, "character", place.characterId);
    return { id: place.characterId as string, name: String(c?.fields.name ?? "Your character") };
  }
  private async view(s: CampaignScope): Promise<MyRuns> {
    const [place, runs] = await Promise.all([this.repos.scopes.myPlace(s), this.repos.scopes.runs(s)]);
    const me = (await this.repos.scopes.campaignPlayers(s).catch(() => [])).find((p) => p.userId === s.userId);
    const invited = place.invitedTo ?? me?.invitedTo ?? null;
    return {
      runs: runs.filter((r) => r.id === place.runId || r.id === invited?.runId)
        .map((r) => ({ id: r.id, name: r.name, status: r.status, mine: r.id === place.runId, invited: r.id === invited?.runId ? invited.mode : null })),
      character: await this.character(s, place),
    };
  }
  private runScope = (s: CampaignScope, run: RunId) => this.repos.scopes.prove(s.userId, { worldId: s.worldId, campaignId: s.campaignId, runId: run }, "player");

  @Get("runs")
  runs(@Req() req: unknown) {
    return this.view(this.scope(req));
  }

  @Post("runs/:run/join")
  @HttpCode(200)
  async join(@Req() req: unknown, @Param("run") r: string): Promise<MyRuns> {
    const s = this.scope(req);
    const was = await this.repos.scopes.myPlace(s);
    const place = await this.repos.scopes.joinRun(s, r as RunId);
    if (was.runId !== place.runId) {
      const c = (await this.character(s, place))!;
      const me = signed(req).account;
      const rs = await this.runScope(s, r as RunId);
      await recordInRun(this.repos, this.queue, this.gateway, rs, { type: "RunJoined", character: c.id, name: c.name, player: me.id });
      const placed = await partyTokenChange(this.repos, rs, c, "joined");
      if (placed) await recordInRun(this.repos, this.queue, this.gateway, rs, placed);
    }
    return this.view(s);
  }

  @Post("leave")
  @HttpCode(200)
  async leave(@Req() req: unknown): Promise<MyRuns> {
    const s = this.scope(req);
    const place = await this.repos.scopes.myPlace(s);
    if (place.runId) {
      // Proved while still in it: the leaving is recorded in the run it leaves.
      const rs = await this.runScope(s, place.runId);
      const left = await this.repos.scopes.leaveRun(s);
      const c = (await this.character(s, place))!;
      if (left) {
        const gone = await partyTokenChange(this.repos, rs, c, "left");
        await recordInRun(this.repos, this.queue, this.gateway, rs, { type: "RunLeft", character: c.id, name: c.name, player: s.userId, by: null });
        if (gone) await recordInRun(this.repos, this.queue, this.gateway, rs, gone);
      }
    }
    return this.view(s);
  }
}

/** F6a2: a command decided by the run's rules against its state (a refusal is thrown), then published. */
export async function commandInRun(repos: Repos, queue: RunQueue, gateway: RunsGateway, s: RunScope, command: RunCommand) {
  const appended = await queue.run(s.runId, s.userId, command.type, () =>
    repos.runs.append(s, { idempotencyKey: newId(), decide: (st) => decide(st, command, () => 1) }));
  await gateway.published(s, appended);
}

/** F6a1: the party, for a player whose character is in the run. */
@Controller("worlds/:w/campaigns/:c/runs/:r/my-party")
@Needs({ as: "player" })
export class MyPartyController {
  constructor(@Inject(REPOS) private readonly repos: Repos, @Inject(PRESENCE) private readonly presence: Presence) {}
  @Get()
  get(@Req() req: unknown) {
    return partyOf(this.repos, signed(req).scope as RunScope, this.presence);
  }

  /**
   * F6P1 (the old app's checkIn): the player's lobby or play page checks in every few seconds while it's open, so they
   * count as present (for 15 s after). Nothing is written to the run; screens showing who's here ask again every few
   * seconds, as the old app's pages did.
   */
  @Post("presence")
  @HttpCode(200)
  async here(@Req() req: unknown): Promise<Party> {
    const s = signed(req).scope as RunScope;
    if (!(await partyOf(this.repos, s)).members.some((m) => m.userId === s.userId)) throw notFound();
    this.presence.mark(s.runId, s.userId);
    return partyOf(this.repos, s, this.presence);
  }
}

/** F6a1: the run's party for its GM, who can take a player's character out of the run. */
@Controller("worlds/:w/campaigns/:c/runs/:r/party")
export class RunPartyController {
  constructor(
    @Inject(REPOS) private readonly repos: Repos,
    @Inject(RUN_QUEUE) private readonly queue: RunQueue,
    @Inject(RunsGateway) private readonly gateway: RunsGateway,
    @Inject(PRESENCE) private readonly presence: Presence,
  ) {}
  @Get()
  get(@Req() req: unknown) {
    return partyOf(this.repos, signed(req).scope as RunScope, this.presence);
  }

  /** F6a2: the GM plays for an absent player this session, keeps them out, or undoes either (how: null). */
  @Put(":user/attendance")
  @Needs({ changes: true })
  async attend(@Req() req: unknown, @Param("user") user: string, @Body() body: unknown): Promise<Party> {
    const s = signed(req).scope as RunScope;
    const { how } = SetAttendance.parse(body);
    const m = (await partyOf(this.repos, s)).members.find((x) => x.userId === user);
    if (!m) throw notFound();
    await commandInRun(this.repos, this.queue, this.gateway, s, { type: "attend", player: user, name: m.character.name, how: how as Attendance | null });
    return partyOf(this.repos, s, this.presence);
  }

  @Delete(":user")
  @Needs({ changes: true })
  async takeOut(@Req() req: unknown, @Param("user") user: string): Promise<Party> {
    const s = signed(req).scope as RunScope;
    const before = (await partyOf(this.repos, s)).members.find((m) => m.userId === user);
    const taken = await this.repos.scopes.removeFromRun(s, user as UserId);
    if (taken && before) {
      const gone = await partyTokenChange(this.repos, s, before.character, "left");
      await recordInRun(this.repos, this.queue, this.gateway, s, { type: "RunLeft", character: before.character.id, name: before.character.name, player: user, by: s.userId });
      if (gone) await recordInRun(this.repos, this.queue, this.gateway, s, gone);
    }
    return partyOf(this.repos, s, this.presence);
  }
}

export const F3C_CONTROLLERS = [CampaignPlayersController, MyCampaignsController, MyCharacterController, MyRunsController, MyPartyController, RunPartyController];
