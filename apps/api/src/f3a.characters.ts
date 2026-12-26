import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Req } from "@nestjs/common";
import {
  ChangeCharacter, ChangeHealth, CreateCharacter, IF_MATCH, type Roster, type RosterEntry,
  type Character, type CharacterFields, type Gear, type Stack, type CreatureFields, type EquipSlot, type OwnFields, type OwnKey, type ScopeRef,
} from "@wanderlust/contracts";
import type { ArtifactId } from "@wanderlust/domain";
import { abilitiesOf, characterLine, overlay, ranksHeld, sourcesOf } from "@wanderlust/engine/characterSheet";
import { creatureProblems } from "@wanderlust/engine/creatureCard";
import { fromEquipment, gearProblems, worn, type GearItem } from "@wanderlust/engine/gear";
import {
  conflict, getMedia, invalid, notFound,
  newId, refused, type AuthoringScope, type CampaignScope, type FoldedArtifact, type ReadScope, type RunScope, type WorldScope,
} from "@wanderlust/services";
import type { RunEvent } from "@wanderlust/engine/run";
import { healthIn, type RunHealth } from "@wanderlust/engine/health";
import { systemOf } from "./system.ts";
import { RunsGateway } from "./runs.gateway.ts";
import { RUN_QUEUE, type RunQueue } from "./runs.queue.ts";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { DRAFTS, REPOS, type Drafts, type Repos } from "./deps.ts";
import { capital, gearOf, settleCopies } from "./f2c.items.ts";
import { equipLink, fieldsOf as creatureFieldsOf, PICTURES, PICTURE_WORDS } from "./f2d.creatures.ts";

/**
 * F3a's calls: a world's and a campaign's characters (C1a) (packages/contracts/src/f3a.ts; G0d D17). A character keeps its name and its
 * own values under the creature's field names (null: the creature's); its creature, rank, own pictures and, when its
 * equipment is its own, the items in its slots are links, every one checked in the campaign. Reading it lays its own
 * values over its creature as the campaign sees it now, and assembles what it can do (G5).
 */

/** Its own values that are fields (pictures and equipment are links). */
const STORED = ["type", "description", "height", "health", "attributes", "movement", "effects", "actions", "gear", "background"] as const;
type Folded = FoldedArtifact<"character">;
type Link = { kind: string; to: ArtifactId };
const linkTo = (f: Folded, kind: string) => f.links.find((l) => l.kind === kind)?.to ?? null;
/** An item as the gear rules see it (F3b). */
export const gearItem = (i: { id: string; fields: Record<string, unknown> }): GearItem => {
  const g = gearOf(i.fields);
  return { id: i.id, name: String(i.fields.name), slots: g.slots, hands: g.hands, maxStack: g.stackable ? g.maxStack ?? null : null, capacity: g.capacity, size: g.size };
};

/**
 * Gear as stored (D14a: fields hold no identities): each stack names its item by number, and a `gear:<n>` link goes
 * from the character to that item.
 */
type StoredStack = { item: number; count: number; contents: StoredStack[] };
function gearStored(gear: Gear): { stored: Record<string, StoredStack | null>; links: Link[] } {
  const ids: string[] = [];
  const n = (id: string) => (ids.includes(id) ? ids.indexOf(id) : ids.push(id) - 1);
  const enc = (st: Stack): StoredStack => ({ item: n(st.item), count: st.count, contents: st.contents.map(enc) });
  const stored = Object.fromEntries(Object.entries(gear).map(([slot, st]) => [slot, st ? enc(st) : null]));
  return { stored, links: ids.map((to, i) => ({ kind: `gear:${i}`, to: to as ArtifactId })) };
}
function gearRead(f: Folded, stored: Record<string, StoredStack | null>): Gear {
  const dec = (st: StoredStack): Stack => ({ item: linkTo(f, `gear:${st.item}`) ?? "", count: st.count, contents: st.contents.map(dec) });
  return Object.fromEntries(Object.entries(stored).map(([slot, st]) => [slot, st ? dec(st) : null])) as Gear;
}

/** Its own values as the contract says them, from what's stored. */
function ownOf(f: Folded, items: Set<string>): OwnFields {
  const raw = f.fields as Record<string, unknown>;
  const own: Record<string, unknown> = Object.fromEntries(STORED.filter((k) => raw[k] !== undefined && raw[k] !== null).map((k) => [k, raw[k]]));
  if (own.gear) own.gear = gearRead(f, own.gear as Record<string, StoredStack | null>);
  for (const k of Object.keys(PICTURES) as (keyof typeof PICTURES)[]) {
    const to = linkTo(f, PICTURES[k]);
    if (to) own[k] = to;
  }
  const slots = raw.slots as EquipSlot[] | null | undefined;
  if (slots) own.equipment = Object.fromEntries(slots.map((slot) => { const to = linkTo(f, equipLink(slot)); return [slot, to && items.has(to) ? to : null]; }));
  return own as OwnFields;
}

export const linksOf = (creature: string, rank: string | null, own: OwnFields): Link[] => [
  { kind: "creature", to: creature as ArtifactId },
  ...(rank ? [{ kind: "rank", to: rank as ArtifactId }] : []),
  ...(Object.keys(PICTURES) as (keyof typeof PICTURES)[]).flatMap((k) => (own[k] ? [{ kind: PICTURES[k], to: own[k] as ArtifactId }] : [])),
  ...Object.entries(own.equipment ?? {}).flatMap(([slot, to]) => (to ? [{ kind: equipLink(slot), to: to as ArtifactId }] : [])),
  ...(own.gear ? gearStored(own.gear).links : []),
];

/**
 * C1a rework (Loren, 2026-12-23: a character is "simply initialized from a template (creature)"): every value the
 * creature has, copied into the character once, under what it was given; after this nothing reads through.
 */
export function materialize(creature: CreatureFields, own: OwnFields): OwnFields {
  const { name: _n, playable: _p, equipment, ...rest } = creature;
  const copied = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined && v !== null)) as OwnFields;
  return { ...copied, equipment, gear: fromEquipment(own.equipment ?? equipment), ...own };
}

/** What's stored for these own values: each field, null where the creature's is used again. */
export function storedOf(own: Record<string, unknown>, keys: string[]) {
  const out: Record<string, unknown> = {};
  for (const k of keys) {
    if (k === "gear") out.gear = own.gear ? gearStored(own.gear as Gear).stored : null;
    else if ((STORED as readonly string[]).includes(k)) out[k] = own[k] ?? null;
    if (k === "equipment") out.slots = own.equipment ? Object.keys(own.equipment as object) : null;
  }
  return out;
}

export const ifMatch = (req: unknown): number => {
  const raw = ((req as { headers: Record<string, string | undefined> }).headers[IF_MATCH] ?? "").replace(/"/g, "").trim();
  if (!/^\d+$/.test(raw)) throw invalid("Name the revision you changed in If-Match.");
  return Number(raw);
};
const ref = (s: AuthoringScope): ScopeRef => ({ worldId: s.worldId, campaignId: s.level === "campaign" ? s.campaignId : null });

/** Everything a character's reading needs from the campaign, read once (F3a; F3c2's player reads the same). */
  export async function campaignWorld(repos: Repos, s: ReadScope) {
    const [creatures, items, ranks, professions] = await Promise.all([
      repos.authoring.list(s, "creature"), repos.authoring.list(s, "item"), repos.authoring.list(s, "rank"), repos.authoring.list(s, "profession"),
    ]);
    const itemIds = new Set(items.map((i) => i.id as string));
    return { creatures, items, ranks, professions, itemIds };
  }

export type CampaignWorld = Awaited<ReturnType<typeof campaignWorld>>;

/** A character as the API answers it: its sheet (its own values, copied from its creature when it was made), its rank, what it can do and its gear. */
  export function characterView(f: Folded, w: CampaignWorld): Character {
    const creatureId = linkTo(f, "creature")!;
    const rankId = linkTo(f, "rank");
    const c = w.creatures.find((x) => x.id === creatureId);
    // C1a rework: the character's own values only; nothing reads through to the creature it started from.
    const creature: CreatureFields = creatureFieldsOf({ name: f.fields.name }, [], w.itemIds);
    const own = ownOf(f, w.itemIds);
    const gear = own.gear ?? fromEquipment(own.equipment ?? {});
    const { gear: _ownGear, ...ownSheet } = own;
    const sheet = { ...(overlay(creature as unknown as Record<string, unknown>, ownSheet as Record<string, unknown>, f.fields.name) as unknown as CreatureFields), equipment: worn(gear) };
    const professionName = (id: string | null) => String(w.professions.find((p) => p.id === id)?.fields.name ?? "");
    const chain = w.ranks.map((r) => ({
      id: r.id as string, follows: r.links.filter((l) => l.kind === "follows").map((l) => l.to as string),
      name: String(r.fields.name), profession: professionName(r.links.find((l) => l.kind === "profession")?.to ?? null),
      modifiers: (r.fields.modifiers ?? []) as { target: string; value: string }[], actions: (r.fields.actions ?? []) as never[],
    }));
    const held = ranksHeld(rankId, chain);
    const rank = held.length ? { name: held[held.length - 1]!.name, profession: held[held.length - 1]!.profession } : null;
    const creatureName = c ? String(c.fields.name) : "(a removed creature)";
    const items = w.items.map((i) => ({ id: i.id as string, fields: i.fields as never }));
    return {
      id: f.id, revision: f.base, origin: f.overlaid ? "changed-here" : f.origin === "run" ? "run" : f.origin === "campaign" ? "campaign" : "world",
      fields: { name: f.fields.name, creature: creatureId, rank: rankId, own } as CharacterFields,
      sheet, creatureName, rank,
      card: characterLine(sheet as never, creatureName, rank),
      abilities: abilitiesOf(sourcesOf(sheet as never, held, items), creatureName),
      gear,
    };
  }


/** A world's or a campaign's characters (C1a: a world has its own, which every campaign on it can use). */
class CharactersRoutes {
  constructor(protected readonly repos: Repos, protected readonly drafts: Drafts) {}
  private scope = (req: unknown) => signed(req).scope as AuthoringScope;
  private announce(s: AuthoringScope, id: string, revision: number, removed = false) {
    this.drafts.changed({ ref: { scope: ref(s), kind: "character", id, revision }, removed });
  }

  private world(s: AuthoringScope) { return campaignWorld(this.repos, s); }
  private view(f: Folded, w: CampaignWorld): Character { return characterView(f, w); }

  /** Throws `invalid` naming each problem; returns its own values with their copies settled. */
  private check(s: AuthoringScope, creature: string, rank: string | null, own: OwnFields, was: OwnFields | null) {
    return checkOwn(this.repos, s, creature, rank, own, was);
  }


  @Get("characters")
  async list(@Req() req: unknown) {
    const s = this.scope(req);
    const [w, placements, levels, locations] = await Promise.all([this.world(s),
      this.repos.authoring.list(s, "placement"), this.repos.authoring.list(s, "level"), this.repos.authoring.list(s, "location")]);
    // C1b: where each is placed, for reference (the placements this scope sees: the world's, with a campaign's moves).
    const placeOf = (level: string) => {
      const l = levels.find((x) => x.id === level);
      const at = l?.links.find((k) => k.kind === "location")?.to;
      return String(locations.find((x) => x.id === at)?.fields.name ?? l?.fields.name ?? "");
    };
    const placed = new Map<string, Set<string>>();
    for (const p of placements) {
      const who = p.links.find((k) => k.kind === "character")?.to, level = p.links.find((k) => k.kind === "level")?.to;
      if (!who || !level) continue;
      const name = placeOf(level);
      if (name) placed.set(who, (placed.get(who) ?? new Set()).add(name));
    }
    return (await this.repos.authoring.list(s, "character")).map((f) => ({ ...this.view(f, w), placedAt: [...(placed.get(f.id) ?? [])].sort() }));
  }

  @Get("characters/:id")
  async get(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const f = await this.repos.authoring.get(s, "character", id as ArtifactId);
    if (!f) throw notFound();
    return this.view(f, await this.world(s));
  }

  @Post("characters")
  @Needs({ changes: true })
  async create(@Req() req: unknown, @Body() body: unknown) {
    const s = this.scope(req);
    const { name, creature, rank, own = {} } = CreateCharacter.parse(body).fields;
    const w = await this.world(s);
    const c = w.creatures.find((x) => x.id === creature);
    const full = c ? materialize(creatureFieldsOf(c.fields, c.links, w.itemIds), own) : own;
    const settled = await this.check(s, creature, rank, full, null);
    const made = await this.repos.authoring.create(s, {
      kind: "character", fields: { name, ...storedOf(settled, Object.keys(settled)) } as never, links: linksOf(creature, rank, settled),
    });
    this.announce(s, made.id, made.base);
    return this.view(made, await this.world(s));
  }

  @Patch("characters/:id")
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const { fields: changes } = ChangeCharacter.parse(body);
    const s = this.scope(req);
    const current = await this.repos.authoring.get(s, "character", id as ArtifactId);
    if (!current) throw notFound();
    const w = await this.world(s);
    const was = this.view(current, w).fields;
    const creature = changes.creature ?? was.creature;
    const rank = changes.rank !== undefined ? changes.rank : was.rank;
    const posted = (changes.own ?? {}) as Record<OwnKey, unknown>;
    const own = Object.fromEntries(Object.entries({ ...was.own, ...posted }).filter(([, v]) => v !== null && v !== undefined)) as OwnFields;
    const settled = await this.check(s, creature, rank, own, was.own);
    const fields = { ...(changes.name ? { name: changes.name } : {}), ...storedOf(settled, Object.keys(posted)) };
    const revised = await this.repos.authoring.revise(s, "character", id as ArtifactId, ifMatch(req), { fields: fields as never, links: linksOf(creature, rank, settled) });
    this.announce(s, revised.id, revised.base);
    return this.view(revised, await this.world(s));
  }

  @Delete("characters/:id")
  @HttpCode(204)
  @Needs({ changes: true })
  async remove(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const base = ifMatch(req);
    await this.repos.authoring.remove(s, "character", id as ArtifactId, base);
    this.announce(s, id, base + 1, true);
  }
}

@Controller("worlds/:w")
export class WorldCharactersController extends CharactersRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

@Controller("worlds/:w/campaigns/:c")
export class CampaignCharactersController extends CharactersRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

/**
 * F3d1: a run's characters, for its GM. The campaign's characters as the run sees them (through its pinned campaign
 * version), each read through until the run changes it, and those made in the run. Every change is a run event
 * (decision 11), appended in the run's queue and sent to its screens; players' characters stay out until F7.
 */
@Controller("worlds/:w/campaigns/:c/runs/:r")
export class RunCharactersController {
  constructor(
    @Inject(REPOS) private readonly repos: Repos,
    @Inject(RUN_QUEUE) private readonly queue: RunQueue,
    @Inject(RunsGateway) private readonly gateway: RunsGateway,
  ) {}
  private scope = (req: unknown) => signed(req).scope as RunScope;

  private async players(s: RunScope) {
    return new Set((await this.repos.scopes.campaignPlayers(s as unknown as CampaignScope)).map((p) => p.characterId).filter(Boolean) as string[]);
  }
  private async mine(s: RunScope, id: string) {
    const f = await this.repos.authoring.get(s, "character", id as ArtifactId);
    if (!f || (await this.players(s)).has(f.id)) throw notFound();
    return f;
  }
  private async check(s: RunScope, creature: string, rank: string | null, own: OwnFields, was: OwnFields | null) {
    // Copied effects and actions are made in a layer, and a run's layer is written only by its events: they stay the campaign's.
    const { effects, actions, ...rest } = own;
    const settled = await checkOwn(this.repos, s, creature, rank, rest as OwnFields, was);
    return { ...settled, ...(effects ? { effects } : {}), ...(actions ? { actions } : {}) } as OwnFields;
  }
  private async record(s: RunScope, event: RunEvent) {
    const appended = await this.queue.run(s.runId, s.userId, event.type, () =>
      this.repos.runs.append(s, { idempotencyKey: newId(), decide: (st) => (st.status === "ended" ? { ok: false, reason: "run-ended", message: "This run has ended." } : { ok: true, events: [event] }) }));
    await this.gateway.published(s, appended);
  }

  /**
   * F3d2: a health change decided against the run's health as its events have it, in the run's queue, appended only if
   * nothing was recorded since it read them (the expected position), then sent to its screens.
   */
  private async health(s: RunScope, make: (now: Map<string, RunHealth>) => RunEvent[]) {
    const appended = await this.queue.run(s.runId, s.userId, "health", async () => {
      const recorded = await this.repos.runs.read(s);
      const events = make(healthIn(recorded.map((r) => r.event)));
      return this.repos.runs.append(s, {
        idempotencyKey: newId(), expectedPosition: recorded.at(-1)?.position ?? 0,
        decide: (st) => (st.status === "ended" ? { ok: false, reason: "run-ended", message: "This run has ended." } : { ok: true, events }),
      });
    });
    await this.gateway.published(s, appended);
  }

  /** F3d2: the run's roster: each of its characters with its health, those the system calls down last, marked so. */
  @Get("roster")
  async roster(@Req() req: unknown): Promise<Roster> {
    const s = this.scope(req);
    const [characters, recorded, system] = await Promise.all([this.list(req), this.repos.runs.read(s), systemOf(this.repos, s)]);
    const health = healthIn(recorded.map((r) => r.event));
    const entries: RosterEntry[] = characters.map((c) => {
      const h = health.get(c.id) ?? null;
      return { id: c.id, name: c.fields.name, card: c.card, origin: c.origin, healthDice: c.sheet.health, health: h, down: h ? system.isDown(h) : false };
    });
    entries.sort((a, b) => Number(a.down) - Number(b.down) || a.name.localeCompare(b.name));
    return { characters: entries, rollsHealth: system.rollsHealth() };
  }

  /** F3d2 (decision 10): the GM's Roll for a character's maximum health in the run, once; each die kept. */
  @Post("characters/:id/health/roll")
  @Needs({ changes: true })
  async rollHealth(@Req() req: unknown, @Param("id") id: string): Promise<Roster> {
    const s = this.scope(req);
    const c = characterView(await this.mine(s, id), await campaignWorld(this.repos, s));
    const system = await systemOf(this.repos, s);
    await this.health(s, (now) => {
      if (now.has(c.id)) throw refused("already-rolled", `${c.fields.name}'s health has been rolled in this run.`);
      if (!system.rollsHealth()) throw refused("no-health-roll", "This world's system has no health roll.");
      const r = system.rollHealth(c.sheet.health);
      return [{ type: "CharacterHealthRolled", id: c.id, name: c.fields.name, dice: c.sheet.health, rolls: r.dice.map((d) => d.value), plus: r.plus, max: Math.max(1, r.total) }];
    });
    return this.roster(req);
  }

  /** F3d2 (decision 9): the GM damages, heals, sets temporary health or restores a character in the run. */
  @Post("characters/:id/health")
  @Needs({ changes: true })
  async changeHealth(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<Roster> {
    const { how, amount } = ChangeHealth.parse(body);
    const s = this.scope(req);
    const c = await this.mine(s, id);
    const name = String(c.fields.name);
    const system = await systemOf(this.repos, s);
    await this.health(s, (now) => {
      const h = now.get(c.id);
      if (!h) throw refused("not-rolled", `Roll ${name}'s health first.`);
      const after = system.changeHealth(h, how, amount, name);
      if (typeof after === "string") throw invalid(after);
      const { said, ...left } = after;
      return [{ type: "CharacterHealthSet", id: c.id, name, how, amount: how === "restore" ? h.max - h.current : amount, ...left }, ...said.map((x) => ({ type: "RuleSaid" as const, id: c.id, ...x }))];
    });
    return this.roster(req);
  }

  @Get("characters")
  async list(@Req() req: unknown): Promise<Character[]> {
    const s = this.scope(req);
    const [w, players] = await Promise.all([campaignWorld(this.repos, s), this.players(s)]);
    return (await this.repos.authoring.list(s, "character")).filter((f) => !players.has(f.id)).map((f) => characterView(f, w));
  }

  @Get("characters/:id")
  async get(@Req() req: unknown, @Param("id") id: string): Promise<Character> {
    const s = this.scope(req);
    return characterView(await this.mine(s, id), await campaignWorld(this.repos, s));
  }

  @Post("characters")
  @Needs({ changes: true })
  async create(@Req() req: unknown, @Body() body: unknown): Promise<Character> {
    const s = this.scope(req);
    const { name, creature, rank, own = {} } = CreateCharacter.parse(body).fields;
    if (own.effects?.length || own.actions?.length) throw refused("campaign-only", "A character's own effects and actions are given in the campaign, not in a run.");
    const w = await campaignWorld(this.repos, s);
    const c = w.creatures.find((x) => x.id === creature);
    const full = c ? materialize(creatureFieldsOf(c.fields, c.links, w.itemIds), own) : own; // C1a rework: copied once
    const settled = await this.check(s, creature, rank, full, null);
    const id = newId<ArtifactId>();
    await this.record(s, { type: "RunCharacterWritten", id, made: true, fields: { name, ...storedOf(settled, Object.keys(settled)) }, links: linksOf(creature, rank, settled) });
    return characterView((await this.repos.authoring.get(s, "character", id))!, await campaignWorld(this.repos, s));
  }

  @Patch("characters/:id")
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<Character> {
    const { fields: changes } = ChangeCharacter.parse(body);
    const s = this.scope(req);
    const current = await this.mine(s, id);
    if (ifMatch(req) !== current.base) throw conflict();
    const w = await campaignWorld(this.repos, s);
    const was = characterView(current, w).fields;
    const posted = (changes.own ?? {}) as Record<OwnKey, unknown>;
    if (Object.keys(posted).some((k) => k === "effects" || k === "actions")) throw refused("campaign-only", "A character's own effects and actions are changed in the campaign, not in a run.");
    const creature = changes.creature ?? was.creature;
    const rank = changes.rank !== undefined ? changes.rank : was.rank;
    const own = Object.fromEntries(Object.entries({ ...was.own, ...posted }).filter(([, v]) => v !== null && v !== undefined)) as OwnFields;
    const settled = await this.check(s, creature, rank, own, was.own);
    const fields = { ...(changes.name ? { name: changes.name } : {}), ...storedOf(settled, Object.keys(posted)) };
    await this.record(s, { type: "RunCharacterWritten", id: current.id, made: false, fields, links: linksOf(creature, rank, settled) });
    return characterView((await this.repos.authoring.get(s, "character", current.id as ArtifactId))!, await campaignWorld(this.repos, s));
  }

  /** Gives a campaign character's run changes back: it reads as the campaign's again. */
  @Post("characters/:id/revert")
  @Needs({ changes: true })
  async revert(@Req() req: unknown, @Param("id") id: string): Promise<Character> {
    const s = this.scope(req);
    const current = await this.mine(s, id);
    if (current.origin === "run") throw refused("not-overlaid", "It was made in this run; there's no campaign's version to go back to.");
    if (ifMatch(req) !== current.base) throw conflict();
    await this.record(s, { type: "RunCharacterGivenBack", id: current.id });
    return characterView((await this.repos.authoring.get(s, "character", current.id as ArtifactId))!, await campaignWorld(this.repos, s));
  }
}

export const F3A_CONTROLLERS = [WorldCharactersController, CampaignCharactersController, RunCharactersController];

/** A character's own values checked (and its copied effects and actions settled), refused saying why; F3c2b uses it for the player's changes too. */
export async function checkOwn(repos: Repos, s: ReadScope, creature: string, rank: string | null, own: OwnFields, was: OwnFields | null) {
  const problems: string[] = [];
  // C1a rework: only a new character needs its creature; after that its slots are its own.
  const theCreature = await repos.authoring.get(s, "creature", creature as ArtifactId);
  if (!theCreature && !was) problems.push("there's no such creature here");
  const slotsOf = (items: GearItem[]) => Object.keys(own.equipment ?? was?.equipment
    ?? (theCreature ? creatureFieldsOf(theCreature.fields, theCreature.links, new Set(items.map((i) => i.id))).equipment : {})) as EquipSlot[];
  if (own.gear) {
    const items = (await repos.authoring.list(s, "item")).map((i) => gearItem({ id: i.id, fields: i.fields as Record<string, unknown> }));
    const slots = slotsOf(items);
    problems.push(...gearProblems(own.gear, slots, items, (await systemOf(repos, s)).gearRules()).map((p) => p.replace(/\.$/, "").replace(/^./, (c) => c.toLowerCase())));
  }
  if (rank && !(await repos.authoring.get(s, "rank", rank as ArtifactId))) problems.push("there's no such rank here");
  if (own.health !== undefined) problems.push(...creatureProblems({ health: own.health }));
  let settled = own;
  if (own.effects || own.actions) {
    if (s.level === "run") throw refused("campaign-only", "A character's own effects and actions are given in the campaign, not in a run.");
    const copies = await settleCopies(repos, s, { effects: own.effects ?? [], actions: own.actions ?? [] }, was ? { effects: was.effects ?? [], actions: was.actions ?? [] } : null, "character");
    problems.push(...copies.problems);
    settled = { ...own, ...(own.effects ? { effects: copies.effects } : {}), ...(own.actions ? { actions: copies.actions } : {}) };
  }
  for (const k of Object.keys(PICTURES) as (keyof typeof PICTURES)[]) {
    const id = own[k];
    if (!id) continue;
    const m = await getMedia(repos.authoring, repos.media, s as WorldScope, id as ArtifactId);
    if (!m || m.kind !== "image") problems.push(`the ${PICTURE_WORDS[k]} isn't an image in the world's media`);
  }
  for (const [slot, id] of Object.entries(own.equipment ?? {})) {
    if (!id) continue;
    const item = await repos.authoring.get(s, "item", id as ArtifactId);
    if (!item) { problems.push(`there's no such item here for the ${slot} slot`); continue; }
    const fits = gearOf(item.fields).slots;
    if (!fits.includes(slot as EquipSlot)) problems.push(`${item.fields.name} can't go in the ${slot} slot (${fits.length ? `it goes in: ${fits.join(", ")}` : "it can't be equipped"})`);
  }
  if (problems.length) throw invalid(problems.map((p) => `${capital(p)}.`).join(" "));
  return settled;
}
