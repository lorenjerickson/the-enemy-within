import { z } from "zod";
import { HeldList, HeldThing, WorldsOwn, HeldAsks, type ChangeHeld, type CreateHeld, IsOn, type PutOn, PlacedFind, type PlaceFind, AddedGrant, type AddGrant, FilterResult, type FilterDraft, type FormulaDraft, type TryFilter, ConditionResult, type ConditionDraft, type TryCondition, AreaCounts, Objective, type CreateObjective, type ChangeObjective, Discovery, DiscoverySpot, AttachableThing, ThingCheck, Reveal, ObjectiveState, RunCheck, AskedRoll, MyRolls, RollMode, type RevealDiscovery, type Attachable, type CreateDiscovery, type ChangeDiscovery, type DiscoverySpotFields, Accepted, ACTING_AS, G6_ROUTES, MediaAsset, MediaInUse, MediaList, UploadRequest, UploadTicket, SystemSounds, kindOfType, MEDIA_LIMITS, formatBytes, RunCard, RunView, ApiError, CampaignCard, CampaignSummary, IF_MATCH, Invitation, Item, Me, Spectators, UserRow, Users, Version, WorldSummary, CampaignVersion, Dashboard, RebasePreview, RunPin, Effect, Action, type ActionFields, Creature, type CreatureFields, Profession, type ProfessionFields, Rank, type RankFields, Script, type ScriptFields, Location, type LocationFields, Level, type LevelFields, type CreateLevel, Structure, BrokenStructure, Tile, Light, MapEffect, Ambient, Sound, MapNote, MapControl, Placement, PartyStart, CreatePlacement, CreatePartyStart, RunToken, Terrain, Hazard, MapTrigger, CreateTerrain, CreateHazard, CreateTrigger, CreateAmbient, CreateSound, CreateNote, CreateControl, type CreateTile, type CreateLight, type CreateMapEffect, type CreateStructure, type ChangeStructure, type Spot, Character, type CreateCharacter, type ChangeCharacter, Roster, type ChangeHealth, type Declare, GiveCommand, LiveView, CampaignPlayers, InvitedPlayer, type InvitePlayer, MyCampaigns, MakeOptions, MyCharacter, type MakeCharacter, type ChangeMyCharacter,
  type ChangeMedia, type MediaFilter, type MediaUse, type MediaUser, type Command, type CreateInvitation, type CreateWorld, type ItemFields, type Role, type ScopeRef, type Opened, type EffectFields, MyRuns, MySessions, MyTavern, Party, RunSessions, Bringable, type BringCharacter, type InviteWatcher, RollAnswer, Sight, SystemSummary, SharedSystem, WorldHome, WorldLists, WorldStarted, MySystem, StartingPoint, SystemView, type Diagram, type CreateSystem, RuleStart, RuleView, Happened, type Sentence, type Example, type Happen, type FieldIn, type EventIn } from "@wanderlust/contracts";

/** F6P2: the GM playing as a player they play for this session (the old app's "Play as"). */
const playAs = (playing?: string) => (playing ? `?playing=${encodeURIComponent(playing)}` : "");
/** F6P8: the GM acting as a token (acting), or playing for a player (playing). */
const actAs = (playing?: string, acting?: string) => (acting ? `?acting=${encodeURIComponent(acting)}` : playAs(playing));

/**
 * The UI's only way to the API (G0e API-23), in the UI's own terms: each call answers a result, never throws for an
 * error the API answered (API-3's errors arrive typed). G2's calls; later slices add theirs.
 */
export type Failure = ApiError | { error: "unauthenticated"; message: string } | { error: "server"; message: string };
export type Result<T> = { ok: true; value: T } | { ok: false; error: Failure };
/** A save's answer: the saved item, or a failure; a conflict also carries what's saved now. */
export type Saved = Result<Item> | { ok: false; error: Failure; saved: Item };
/** F2a: an effect's save, the same way. */
export type SavedEffect = Result<Effect> | { ok: false; error: Failure; saved: Effect };
export type SavedAction = Result<Action> | { ok: false; error: Failure; saved: Action };
export type SavedCreature = Result<Creature> | { ok: false; error: Failure; saved: Creature };
export type SavedProfession = Result<Profession> | { ok: false; error: Failure; saved: Profession };
export type SavedScript = Result<Script> | { ok: false; error: Failure; saved: Script };
export type SavedCharacter = Result<Character> | { ok: false; error: Failure; saved: Character };
export type SavedRank = Result<Rank> | { ok: false; error: Failure; saved: Rank };
export type SavedLocation = Result<Location> | { ok: false; error: Failure; saved: Location };
export type SavedLevel = Result<Level> | { ok: false; error: Failure; saved: Level };
export type SavedStructure = Result<Structure> | { ok: false; error: Failure; saved: Structure };
/** F4c: a save that may answer a conflict with what's saved now. */
export type SavedPart<T> = Result<T> | { ok: false; error: Failure; saved: T };

/** Sends a file's bytes to an upload ticket's URL, telling how far it has got (0 to 1). The browser's default uses
 *  XMLHttpRequest, the only way to see an upload's progress; tests and scripts give their own. */
export type PutFile = (ticket: UploadTicket, file: Blob, progress: (fraction: number) => void) => Promise<boolean>;
/** Why an upload didn't happen, in the approved wording's terms. */
export type UploadFailure = { error: "too-large"; message: string } | { error: "not-a-media-type"; message: string } | { error: "send-failed"; message: string } | Failure;

/** The little of XMLHttpRequest an upload needs (typed here: the client also builds where there's no DOM). */
type Xhr = {
  open(method: string, url: string): void; setRequestHeader(k: string, v: string): void; send(body: Blob): void; status: number;
  onload: (() => void) | null; onerror: (() => void) | null; upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null };
};
const XHR = () => (globalThis as unknown as { XMLHttpRequest?: new () => Xhr }).XMLHttpRequest;
export const xhrPut: PutFile = (ticket, file, progress) => new Promise((done) => {
  const x = new (XHR()!)();
  x.open("PUT", ticket.url);
  for (const [k, v] of Object.entries(ticket.headers)) x.setRequestHeader(k, v);
  x.upload.onprogress = (e) => e.lengthComputable && progress(e.loaded / e.total);
  x.onload = () => done(x.status >= 200 && x.status < 300);
  x.onerror = () => done(false);
  x.send(file);
});
const fetchPut = (doFetch: typeof fetch): PutFile => async (ticket, file, progress) => {
  const r = await doFetch(ticket.url, { method: "PUT", headers: ticket.headers, body: file }).catch(() => null);
  progress(1);
  return !!r?.ok;
};

/** Checks a file before any call: a type the library takes, within its kind's limit; null when it's fine. */
export function checkMediaFile(file: { name: string; type: string; size: number }): Extract<UploadFailure, { error: "too-large" | "not-a-media-type" }> | null {
  const kind = kindOfType(file.type);
  if (!kind) return { error: "not-a-media-type", message: `${file.name} isn't a kind of file the library takes.` };
  if (file.size > MEDIA_LIMITS[kind]) return { error: "too-large", message: `${file.name} is too large (the most for ${kind} is ${formatBytes(MEDIA_LIMITS[kind])}).` };
  return null;
}

export type ClientOptions = {
  baseUrl: string;
  /** The current Auth0 access token (the web app's session holds it). */
  token: () => Promise<string | null | undefined> | string | null | undefined;
  /** The character the GM or player is playing, if any (API-8). */
  actingAs?: () => string | null | undefined;
  fetch?: typeof fetch;
  /** How a file is sent to object storage (default: XMLHttpRequest in a browser, fetch elsewhere). */
  putFile?: PutFile;
};

export function wanderlustClient(o: ClientOptions) {
  const doFetch = o.fetch ?? fetch;
  async function call<T>(method: string, path: string, answer: z.ZodType<T> | null, body?: unknown, revision?: number): Promise<Result<T>> {
    const headers: Record<string, string> = {};
    if (revision !== undefined) headers[IF_MATCH] = String(revision);
    const token = await o.token();
    if (token) headers.authorization = `Bearer ${token}`;
    const acting = o.actingAs?.();
    if (acting) headers[ACTING_AS] = acting;
    if (body !== undefined) headers["content-type"] = "application/json";
    let res: Response;
    try {
      const init = { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: "no-store" };
      res = await doFetch(o.baseUrl.replace(/\/$/, "") + path, init as RequestInit);
    } catch {
      return { ok: false, error: { error: "server", message: "The server couldn't be reached." } };
    }
    if (res.status === 401) return { ok: false, error: { error: "unauthenticated", message: "Sign in again." } };
    const json = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) {
      const e = ApiError.safeParse(json);
      return { ok: false, error: e.success ? e.data : { error: "server", message: "Something went wrong on the server." } };
    }
    if (answer === null) return { ok: true, value: undefined as T };
    const v = answer.safeParse(json);
    return v.success ? { ok: true, value: v.data } : { ok: false, error: { error: "server", message: "The server's answer didn't match the contract." } };
  }
  const id = encodeURIComponent;
  const run = (w: string, c: string, r: string) => `/worlds/${id(w)}/campaigns/${id(c)}/runs/${id(r)}`;
  /**
   * A world's or a campaign's drafts, in the screens' terms (G3). Saving names the revision the screen loaded; if someone
   * saved since, the answer is a conflict carrying what's saved now, so the screen can show both and let the person
   * choose ("Keep mine" saves their changes over the newer revision; "Take theirs" just uses it).
   */
  function drafts(scope: ScopeRef) {
    const base = `/worlds/${id(scope.worldId)}${scope.campaignId ? `/campaigns/${id(scope.campaignId)}` : ""}${scope.campaignId && scope.runId ? `/runs/${id(scope.runId)}` : ""}`;
    const items = `${base}/items`;
    const item = (i: string) => `${items}/${id(i)}`;
    return {
      scope,
      items: () => call("GET", items, z.array(Item)),
      item: (itemId: string) => call("GET", item(itemId), Item),
      add: (fields: ItemFields) => call("POST", items, Item, { fields }),
      async save(loaded: Item, changes: Partial<ItemFields>): Promise<Saved> {
        const r = await call("PATCH", item(loaded.id), Item, { fields: changes }, loaded.revision);
        if (r.ok || r.error.error !== "conflict") return r;
        const now = await call("GET", item(loaded.id), Item);
        return now.ok ? { ok: false, error: r.error, saved: now.value } : now;
      },
      remove: (loaded: Item) => call("DELETE", item(loaded.id), null, undefined, loaded.revision),
      /** In a campaign: back to the world's item. */
      revert: (loaded: Item) => call("DELETE", `${item(loaded.id)}/overlay`, Item, undefined, loaded.revision),
      /** F2a: the scope's effects (a world's first look gives it the starter library), and saving them like items. */
      effects: {
        list: () => call("GET", `${base}/effects`, z.array(Effect)),
        get: (effectId: string) => call("GET", `${base}/effects/${id(effectId)}`, Effect),
        add: (fields: EffectFields) => call("POST", `${base}/effects`, Effect, { fields }),
        async save(loaded: Effect, changes: Partial<EffectFields>): Promise<SavedEffect> {
          const at = `${base}/effects/${id(loaded.id)}`;
          const r = await call("PATCH", at, Effect, { fields: changes }, loaded.revision);
          if (r.ok || r.error.error !== "conflict") return r;
          const now = await call("GET", at, Effect);
          return now.ok ? { ok: false, error: r.error, saved: now.value } : now;
        },
        remove: (loaded: Effect) => call("DELETE", `${base}/effects/${id(loaded.id)}`, null, undefined, loaded.revision),
        /** In a campaign: back to the world's effect. */
        revert: (loaded: Effect) => call("DELETE", `${base}/effects/${id(loaded.id)}/overlay`, Effect, undefined, loaded.revision),
      },
      /** F2b: actions, each with its card (what it does, as a player reads it). */
      actions: {
        list: () => call("GET", `${base}/actions`, z.array(Action)),
        get: (actionId: string) => call("GET", `${base}/actions/${id(actionId)}`, Action),
        add: (fields: ActionFields) => call("POST", `${base}/actions`, Action, { fields }),
        async save(loaded: Action, changes: Partial<ActionFields>): Promise<SavedAction> {
          const at = `${base}/actions/${id(loaded.id)}`;
          const r = await call("PATCH", at, Action, { fields: changes }, loaded.revision);
          if (r.ok || r.error.error !== "conflict") return r;
          const now = await call("GET", at, Action);
          return now.ok ? { ok: false, error: r.error, saved: now.value } : now;
        },
        remove: (loaded: Action) => call("DELETE", `${base}/actions/${id(loaded.id)}`, null, undefined, loaded.revision),
        /** In a campaign: back to the world's action. */
        revert: (loaded: Action) => call("DELETE", `${base}/actions/${id(loaded.id)}/overlay`, Action, undefined, loaded.revision),
      },
      /** F2d: creatures, each with its card; equipment and pictures are ids, resolved in this world or campaign. */
      creatures: {
        list: () => call("GET", `${base}/creatures`, z.array(Creature)),
        get: (creatureId: string) => call("GET", `${base}/creatures/${id(creatureId)}`, Creature),
        add: (fields: CreatureFields) => call("POST", `${base}/creatures`, Creature, { fields }),
        async save(loaded: Creature, changes: Partial<CreatureFields>): Promise<SavedCreature> {
          const at = `${base}/creatures/${id(loaded.id)}`;
          const r = await call("PATCH", at, Creature, { fields: changes }, loaded.revision);
          if (r.ok || r.error.error !== "conflict") return r;
          const now = await call("GET", at, Creature);
          return now.ok ? { ok: false, error: r.error, saved: now.value } : now;
        },
        remove: (loaded: Creature) => call("DELETE", `${base}/creatures/${id(loaded.id)}`, null, undefined, loaded.revision),
        /** In a campaign: back to the world's creature, its equipment and pictures too. */
        revert: (loaded: Creature) => call("DELETE", `${base}/creatures/${id(loaded.id)}/overlay`, Creature, undefined, loaded.revision),
      },
      /** F2e: professions, each with its ranks in chain order on its card; a new one comes with its first rank. */
      professions: {
        list: () => call("GET", `${base}/professions`, z.array(Profession)),
        get: (professionId: string) => call("GET", `${base}/professions/${id(professionId)}`, Profession),
        add: (fields: ProfessionFields, firstRank: string) => call("POST", `${base}/professions`, Profession, { fields, firstRank }),
        async save(loaded: Profession, changes: Partial<ProfessionFields>): Promise<SavedProfession> {
          const at = `${base}/professions/${id(loaded.id)}`;
          const r = await call("PATCH", at, Profession, { fields: changes }, loaded.revision);
          if (r.ok || r.error.error !== "conflict") return r;
          const now = await call("GET", at, Profession);
          return now.ok ? { ok: false, error: r.error, saved: now.value } : now;
        },
        /** Refused while it still has ranks. */
        remove: (loaded: Profession) => call("DELETE", `${base}/professions/${id(loaded.id)}`, null, undefined, loaded.revision),
        revert: (loaded: Profession) => call("DELETE", `${base}/professions/${id(loaded.id)}/overlay`, Profession, undefined, loaded.revision),
      },
      /**
       * F2e: ranks. Adding one that follows a rank adds that rank's next rank; saving `follows` or `profession` moves it;
       * removing one keeps the chain (its next ranks follow what it followed).
       */
      ranks: {
        list: () => call("GET", `${base}/ranks`, z.array(Rank)),
        get: (rankId: string) => call("GET", `${base}/ranks/${id(rankId)}`, Rank),
        add: (fields: RankFields) => call("POST", `${base}/ranks`, Rank, { fields }),
        async save(loaded: Rank, changes: Partial<RankFields>): Promise<SavedRank> {
          const at = `${base}/ranks/${id(loaded.id)}`;
          const r = await call("PATCH", at, Rank, { fields: changes }, loaded.revision);
          if (r.ok || r.error.error !== "conflict") return r;
          const now = await call("GET", at, Rank);
          return now.ok ? { ok: false, error: r.error, saved: now.value } : now;
        },
        remove: (loaded: Rank) => call("DELETE", `${base}/ranks/${id(loaded.id)}`, null, undefined, loaded.revision),
        revert: (loaded: Rank) => call("DELETE", `${base}/ranks/${id(loaded.id)}/overlay`, Rank, undefined, loaded.revision),
      },
      /** F2f: the scripts library. Each lists the scripts it runs with run('…'), and which aren't in the library. */
      scripts: {
        list: () => call("GET", `${base}/scripts`, z.array(Script)),
        get: (scriptId: string) => call("GET", `${base}/scripts/${id(scriptId)}`, Script),
        add: (fields: ScriptFields) => call("POST", `${base}/scripts`, Script, { fields }),
        async save(loaded: Script, changes: Partial<ScriptFields>): Promise<SavedScript> {
          const at = `${base}/scripts/${id(loaded.id)}`;
          const r = await call("PATCH", at, Script, { fields: changes }, loaded.revision);
          if (r.ok || r.error.error !== "conflict") return r;
          const now = await call("GET", at, Script);
          return now.ok ? { ok: false, error: r.error, saved: now.value } : now;
        },
        remove: (loaded: Script) => call("DELETE", `${base}/scripts/${id(loaded.id)}`, null, undefined, loaded.revision),
        revert: (loaded: Script) => call("DELETE", `${base}/scripts/${id(loaded.id)}/overlay`, Script, undefined, loaded.revision),
      },
      /** F4a: locations, a tree (a parent is never itself or inside it); each answers its levels bottom to top. Refused to remove while it has levels or locations inside it. */
      locations: {
        list: () => call("GET", `${base}/locations`, z.array(Location)),
        get: (locationId: string) => call("GET", `${base}/locations/${id(locationId)}`, Location),
        add: (fields: LocationFields) => call("POST", `${base}/locations`, Location, { fields }),
        async save(loaded: Location, changes: Partial<LocationFields>): Promise<SavedLocation> {
          const at = `${base}/locations/${id(loaded.id)}`;
          const r = await call("PATCH", at, Location, { fields: changes }, loaded.revision);
          if (r.ok || r.error.error !== "conflict") return r;
          const now = await call("GET", at, Location);
          return now.ok ? { ok: false, error: r.error, saved: now.value } : now;
        },
        remove: (loaded: Location) => call("DELETE", `${base}/locations/${id(loaded.id)}`, null, undefined, loaded.revision),
        revert: (loaded: Location) => call("DELETE", `${base}/locations/${id(loaded.id)}/overlay`, Location, undefined, loaded.revision),
      },
      /** F4a: levels, bottom to top; a new one goes above or below another (or on top). Its map image comes with a signed address. */
      levels: {
        list: () => call("GET", `${base}/levels`, z.array(Level)),
        get: (levelId: string) => call("GET", `${base}/levels/${id(levelId)}`, Level),
        add: (fields: CreateLevel["fields"], place: CreateLevel["place"] = null) => call("POST", `${base}/levels`, Level, { fields, place }),
        async save(loaded: Level, changes: Partial<Omit<LevelFields, "location" | "position">>): Promise<SavedLevel> {
          const at = `${base}/levels/${id(loaded.id)}`;
          const r = await call("PATCH", at, Level, { fields: changes }, loaded.revision);
          if (r.ok || r.error.error !== "conflict") return r;
          const now = await call("GET", at, Level);
          return now.ok ? { ok: false, error: r.error, saved: now.value } : now;
        },
        remove: (loaded: Level) => call("DELETE", `${base}/levels/${id(loaded.id)}`, null, undefined, loaded.revision),
        revert: (loaded: Level) => call("DELETE", `${base}/levels/${id(loaded.id)}/overlay`, Level, undefined, loaded.revision),
      },
      /** F4b: a level's walls, doors, windows and level links, their ends in feet; a line breaks in two at a point on it. */
      structures: {
        list: (levelId: string) => call("GET", `${base}/levels/${id(levelId)}/structures`, z.array(Structure)),
        get: (structureId: string) => call("GET", `${base}/structures/${id(structureId)}`, Structure),
        add: (fields: CreateStructure["fields"]) => call("POST", `${base}/structures`, Structure, { fields }),
        async save(loaded: Structure, changes: ChangeStructure["fields"]): Promise<SavedStructure> {
          const at = `${base}/structures/${id(loaded.id)}`;
          const r = await call("PATCH", at, Structure, { fields: changes }, loaded.revision);
          if (r.ok || r.error.error !== "conflict") return r;
          const now = await call("GET", at, Structure);
          return now.ok ? { ok: false, error: r.error, saved: now.value } : now;
        },
        breakAt: (loaded: Structure, at: Spot) => call("POST", `${base}/structures/${id(loaded.id)}/break`, BrokenStructure, { at }, loaded.revision),
        remove: (loaded: Structure) => call("DELETE", `${base}/structures/${id(loaded.id)}`, null, undefined, loaded.revision),
        removeAll: (levelId: string) => call("DELETE", `${base}/levels/${id(levelId)}/structures`, null),
        revert: (loaded: Structure) => call("DELETE", `${base}/structures/${id(loaded.id)}/overlay`, Structure, undefined, loaded.revision),
      },
      /** F4c: a level's tiles, lights and map effects: listed per level, added, saved (a conflict answers what's saved), removed, given back. */
      tiles: partsAt<Tile, CreateTile["fields"]>(base, "tiles", Tile),
      lights: partsAt<Light, CreateLight["fields"]>(base, "lights", Light),
      mapEffects: partsAt<MapEffect, CreateMapEffect["fields"]>(base, "map-effects", MapEffect),
      /** F4d: a level's ambient sounds, positional sounds, notes and controls. */
      ambient: partsAt<Ambient, z.input<typeof CreateAmbient>["fields"]>(base, "ambient", Ambient),
      sounds: partsAt<Sound, z.input<typeof CreateSound>["fields"]>(base, "sounds", Sound),
      notes: partsAt<MapNote, z.input<typeof CreateNote>["fields"]>(base, "notes", MapNote),
      controls: partsAt<MapControl, z.input<typeof CreateControl>["fields"]>(base, "controls", MapControl),
      /** F4e: where creatures and the campaign's characters start on a level, and the party's start. */
      placements: partsAt<Placement, z.input<typeof CreatePlacement>["fields"]>(base, "placements", Placement),
      partyStart: partsAt<PartyStart, z.input<typeof CreatePartyStart>["fields"]>(base, "party-start", PartyStart),
      /** F4f: a level's terrain, hazards and triggers. */
      terrain: partsAt<Terrain, z.input<typeof CreateTerrain>["fields"]>(base, "terrain", Terrain),
      hazards: partsAt<Hazard, z.input<typeof CreateHazard>["fields"]>(base, "hazards", Hazard),
      triggers: partsAt<MapTrigger, z.input<typeof CreateTrigger>["fields"]>(base, "triggers", MapTrigger),
      /**
       * F3a, C1a: a world's or a campaign's characters (a world's are every campaign's on it). Each reads over its creature;
       * in a save's `own`, null gives a field back to the creature.
       */
      characters: charactersAt(base),
      discoveries: discoveriesAt(base),
      /** F5b: objectives (a world's, a campaign's, a run's GM's). */
      objectives: objectivesAt(base),
      /** F5a: discoveries' spots on a level (one each, the GM's). */
      discoverySpots: partsAt<DiscoverySpot, DiscoverySpotFields>(base, "discovery-spots", DiscoverySpot),
      /** F3c1: the campaign's players, for its GM (a world has none: not found there). */
      players: {
        list: () => call("GET", `${base}/players`, CampaignPlayers),
        invite: (who: InvitePlayer) => call("POST", `${base}/players`, InvitedPlayer, who),
        withdraw: (userId: string) => call("DELETE", `${base}/players/${id(userId)}`, null),
        /** C1c: the GM approves a player's character here. */
        approve: (userId: string) => call("POST", `${base}/players/${id(userId)}/approve`, null),
      },
      /** F3c2a: a joined player making their character: what they choose from, their health roll, making it. */
      myCharacter: {
        options: () => call("GET", `${base}/my-character/options`, MakeOptions),
        get: () => call("GET", `${base}/my-character`, MyCharacter),
        roll: (creature: string) => call("POST", `${base}/my-character/roll`, MyCharacter, { creature }),
        make: (choices: MakeCharacter) => call("POST", `${base}/my-character`, MyCharacter, choices),
        /** F3c2b: changes what's the player's to change, over the character's revision. */
        change: (revision: number, change: ChangeMyCharacter) => call("PATCH", `${base}/my-character`, MyCharacter, change, revision),
        /** F6a1: the campaign's runs, which one their character is in, and joining or leaving one. */
        runs: () => call("GET", `${base}/my-character/runs`, MyRuns),
        join: (runId: string) => call("POST", `${base}/my-character/runs/${id(runId)}/join`, MyRuns, {}),
        leave: () => call("POST", `${base}/my-character/leave`, MyRuns, {}),
        /** F6a1b: their Tavern characters in this world they can bring here, and bringing one. */
        bringable: () => call("GET", `${base}/my-character/bring`, Bringable),
        bring: (choice: BringCharacter) => call("POST", `${base}/my-character/bring`, MyCharacter, choice),
        /** F6a1: the party of the run their character is in. */
        party: (runId: string) => call("GET", `${base}/runs/${id(runId)}/my-party`, Party),
        /** F6P1: their lobby or play page is open: they count as present (for 15 s after). */
        presence: (runId: string) => call("POST", `${base}/runs/${id(runId)}/my-party/presence`, Party, {}),
      },
    };
  }
  /**
   * A run in the screens' terms (G4): its view, and `do` for a command. `do` picks the command's key once and sends the
   * same key on every retry, so a retried or double-sent command is recorded once (EV9); "busy" and an unreachable
   * server are retried with growing pauses before giving up. The changes arrive as updates (`live().watchRun`).
   */
  /** F4c: one kind of a level's map parts (tiles, lights or map effects) at a world's, campaign's or run's address. */
  const partsAt = <T extends { id: string; revision: number }, F>(base: string, path: string, schema: z.ZodType<T>) => ({
    list: (levelId: string) => call("GET", `${base}/levels/${id(levelId)}/${path}`, z.array(schema)),
    get: (partId: string) => call("GET", `${base}/${path}/${id(partId)}`, schema),
    add: (fields: F) => call("POST", `${base}/${path}`, schema, { fields }),
    async save(loaded: T, changes: Partial<F>): Promise<SavedPart<T>> {
      const at = `${base}/${path}/${id(loaded.id)}`;
      const r = await call("PATCH", at, schema, { fields: changes }, loaded.revision);
      if (r.ok || r.error.error !== "conflict") return r;
      const now = await call("GET", at, schema);
      return now.ok ? { ok: false, error: r.error, saved: now.value } : now;
    },
    remove: (loaded: T) => call("DELETE", `${base}/${path}/${id(loaded.id)}`, null, undefined, loaded.revision),
    revert: (loaded: T) => call("DELETE", `${base}/${path}/${id(loaded.id)}/overlay`, schema, undefined, loaded.revision),
  });
  /** The GM's characters at a campaign's or (F3d1) a run's address; a run's can also be given back to the campaign's. */
  /** F5a: discoveries (a world's, a campaign's, a run's GM's); `on` lists those attached to one thing. */
  const discoveriesAt = (base: string) => ({
    list: (on?: string) => call("GET", `${base}/discoveries${on ? `?on=${id(on)}` : ""}`, z.array(Discovery)),
    get: (discoveryId: string) => call("GET", `${base}/discoveries/${id(discoveryId)}`, Discovery),
    attachable: (kind: Attachable) => call("GET", `${base}/discoveries/attachable?kind=${kind}`, z.array(AttachableThing)),
    /** F5d: a thing's checks, as bands. */
    checks: (thingId: string) => call("GET", `${base}/discoveries/checks?at=${id(thingId)}`, z.array(ThingCheck)),
    add: (fields: CreateDiscovery["fields"]) => call("POST", `${base}/discoveries`, Discovery, { fields }),
    save: (loaded: Discovery, changes: ChangeDiscovery["fields"]) => call("PATCH", `${base}/discoveries/${id(loaded.id)}`, Discovery, { fields: changes }, loaded.revision),
    remove: (loaded: Discovery) => call("DELETE", `${base}/discoveries/${id(loaded.id)}`, null, undefined, loaded.revision),
  });
  const objectivesAt = (base: string) => ({
    list: () => call("GET", `${base}/objectives`, z.array(Objective)),
    get: (objectiveId: string) => call("GET", `${base}/objectives/${id(objectiveId)}`, Objective),
    add: (fields: CreateObjective["fields"]) => call("POST", `${base}/objectives`, Objective, { fields }),
    save: (loaded: Objective, changes: ChangeObjective["fields"]) => call("PATCH", `${base}/objectives/${id(loaded.id)}`, Objective, { fields: changes }, loaded.revision),
    remove: (loaded: Objective) => call("DELETE", `${base}/objectives/${id(loaded.id)}`, null, undefined, loaded.revision),
  });
  const charactersAt = (base: string) => ({
    list: () => call("GET", `${base}/characters`, z.array(Character)),
    get: (characterId: string) => call("GET", `${base}/characters/${id(characterId)}`, Character),
    add: (fields: CreateCharacter["fields"]) => call("POST", `${base}/characters`, Character, { fields }),
    async save(loaded: Character, changes: ChangeCharacter["fields"]): Promise<SavedCharacter> {
      const at = `${base}/characters/${id(loaded.id)}`;
      const r = await call("PATCH", at, Character, { fields: changes }, loaded.revision);
      if (r.ok || r.error.error !== "conflict") return r;
      const now = await call("GET", at, Character);
      return now.ok ? { ok: false, error: r.error, saved: now.value } : now;
    },
    remove: (loaded: Character) => call("DELETE", `${base}/characters/${id(loaded.id)}`, null, undefined, loaded.revision),
    /** F3d1: a campaign character's run changes given back (a run's only). */
    revert: (loaded: Character) => call("POST", `${base}/characters/${id(loaded.id)}/revert`, Character, {}, loaded.revision),
  });
  const playing = (worldId: string, campaignId: string, runId: string) => ({
    view: () => call("GET", run(worldId, campaignId, runId), RunView),
    /** F3d1: what its GM reads as the run sees it (creatures, ranks, items), and its characters. */
    drafts: drafts({ worldId, campaignId, runId }),
    characters: charactersAt(run(worldId, campaignId, runId)),
    /** F5a: the run's discoveries, its own made by its events; the world's and campaign's read as its version has them. */
    discoveries: discoveriesAt(run(worldId, campaignId, runId)),
    objectives: objectivesAt(run(worldId, campaignId, runId)),
    /** F5e1: the GM's reveals in the run, what they gave, and objectives assigned and settled. */
    reveals: {
      of: (discoveryId: string) => call("GET", `${run(worldId, campaignId, runId)}/discoveries/${id(discoveryId)}/reveals`, z.array(Reveal)),
      learned: (characterId: string) => call("GET", `${run(worldId, campaignId, runId)}/characters/${id(characterId)}/learned`, z.array(Reveal)),
      reveal: (discoveryId: string, body: RevealDiscovery) => call("POST", `${run(worldId, campaignId, runId)}/discoveries/${id(discoveryId)}/reveals`, Reveal, body),
      retract: (revealId: string, from: string[]) => call("POST", `${run(worldId, campaignId, runId)}/reveals/${id(revealId)}/retract`, Reveal, { from }),
      state: (objectiveId: string) => call("GET", `${run(worldId, campaignId, runId)}/objectives/${id(objectiveId)}/state`, ObjectiveState),
      assign: (objectiveId: string, to: string[] | null) => call("POST", `${run(worldId, campaignId, runId)}/objectives/${id(objectiveId)}/assign`, ObjectiveState, { to }),
      /** F5e2: the checks a discovery's paths make, and the GM's roll for a character. */
      checks: (discoveryId: string) => call("GET", `${run(worldId, campaignId, runId)}/discoveries/${id(discoveryId)}/checks`, z.array(RunCheck)),
      roll: (body: { at: string; roll: string; character: string }) => call("POST", `${run(worldId, campaignId, runId)}/checks/roll`, z.object({ name: z.string(), asked: z.string(), waiting: z.literal(true) }).or(z.object({ name: z.string(), d20: z.number(), modifier: z.number(), total: z.number(), revealed: z.object({ id: z.string(), name: z.string() }).nullable() })), body),
      settle: (objectiveId: string, outcome: "succeeded" | "failed") => call("POST", `${run(worldId, campaignId, runId)}/objectives/${id(objectiveId)}/settle`, ObjectiveState, { outcome }),
    },
    /** F3d2: the run's roster (its characters' health), the GM's Roll for a character's maximum, and changing health. */
    roster: () => call("GET", `${run(worldId, campaignId, runId)}/roster`, Roster),
    /** F6a1: the run's party (its players' characters), and the GM taking one out. */
    party: () => call("GET", `${run(worldId, campaignId, runId)}/party`, Party),
    /** F6c1: roll requests: the GM asks one on the spot and sees them all; a player (or the GM playing as one) rolls theirs and puts it away. */
    rolls: {
      preset: (character: string, roll: string) => call("GET", `${run(worldId, campaignId, runId)}/rolls/preset?character=${encodeURIComponent(character)}&roll=${encodeURIComponent(roll)}`, z.object({ mode: RollMode })),
      ask: (body: { character: string; roll: string; dc: number | null; blind: boolean; purpose?: string; mode?: "normal" | "advantage" | "disadvantage" | null }) => call("POST", `${run(worldId, campaignId, runId)}/rolls/ask`, z.object({ request: z.string() }).passthrough(), body),
      list: () => call("GET", `${run(worldId, campaignId, runId)}/rolls`, z.array(AskedRoll)),
      mine: (playing?: string) => call("GET", `${run(worldId, campaignId, runId)}/rolls/mine${playing ? `?playing=${encodeURIComponent(playing)}` : ""}`, MyRolls),
      roll: (request: string, playing?: string) => call("POST", `${run(worldId, campaignId, runId)}/rolls/${id(request)}/roll${playing ? `?playing=${encodeURIComponent(playing)}` : ""}`, MyRolls, {}),
      close: (request: string, playing?: string) => call("POST", `${run(worldId, campaignId, runId)}/rolls/${id(request)}/close${playing ? `?playing=${encodeURIComponent(playing)}` : ""}`, MyRolls, {}),
    },
    takeOut: (userId: string) => call("DELETE", `${run(worldId, campaignId, runId)}/party/${id(userId)}`, Party),
    /** F6a2: the GM plays for an absent player this session, keeps them out, or undoes it (null). */
    attend: (userId: string, how: "played-for" | "kept-out" | null) => call("PUT", `${run(worldId, campaignId, runId)}/party/${id(userId)}/attendance`, Party, { how }),
    /** F4e: the run's tokens where they start (its GM's). */
    tokens: () => call("GET", `${run(worldId, campaignId, runId)}/tokens`, z.array(RunToken)),
    /** F6b1: what this viewer sees of the run's map. */
    sight: (as?: string, playing?: string, acting?: string) => call("GET", `${run(worldId, campaignId, runId)}/sight${acting ? `?acting=${encodeURIComponent(acting)}` : as ? `?as=${encodeURIComponent(as)}` : playing ? `?playing=${encodeURIComponent(playing)}` : ""}`, Sight),
    /** F6b2: walk a token to a spot (the GM any token; a player their own character's). */
    /** F6P3: the run's sessions, the latest first (its GM only). */
    sessions: () => call("GET", `${run(worldId, campaignId, runId)}/sessions`, RunSessions),
    moveToken: (token: string, to: { x: number; y: number }, playing?: string, running?: boolean, acting?: string) => call("POST", `${run(worldId, campaignId, runId)}/sight/tokens/${encodeURIComponent(token)}/move${actAs(playing, acting)}`, Sight, running ? { to, run: true } : { to }),
    /** One of the system's own events, declared for the viewer's character. */
    /** What the run holds that this person may see, and the commands they can give now. */
    live: (playing?: string) => call("GET", `${run(worldId, campaignId, runId)}/live${actAs(playing)}`, LiveView),
    command: (what: GiveCommand, playing?: string) => call("POST", `${run(worldId, campaignId, runId)}/live/command${actAs(playing)}`, LiveView, what),
    declare: (what: Declare, playing?: string, acting?: string) => call("POST", `${run(worldId, campaignId, runId)}/sight/declare${actAs(playing, acting)}`, Sight, what),
    /** An encounter's round: `encounter/start`, `/ready`, `/play`…, `plan/<id>/remove`, or `ties/<id>/<token>`: the GM's answer to who goes first. */
    encounter: (what: string, playing?: string, acting?: string) => call("POST", `${run(worldId, campaignId, runId)}/sight/${what}${actAs(playing, acting)}`, Sight, {}),
    /** F6P9: the GM places a party character in the start area (the old "Place the party"). */
    placeCharacter: (character: string, at: { x: number; y: number }) => call("POST", `${run(worldId, campaignId, runId)}/sight/place`, Sight, { character, at }),
    /** F6P8: the GM puts a token down at once (the old hold and drag). */
    putToken: (token: string, to: { x: number; y: number }) => call("POST", `${run(worldId, campaignId, runId)}/sight/tokens/${encodeURIComponent(token)}/put`, Sight, { to }),
    /** F6b3: the GM settles a held walk: carry on, stop there, or step in with a note. */
    settleHold: (hold: string, settle: { how: "carry-on" | "stop" | "step-in"; note?: string }) => call("POST", `${run(worldId, campaignId, runId)}/sight/holds/${encodeURIComponent(hold)}/settle`, Sight, settle),
    /** F6b4b: ping a spot on the level this viewer is shown. */
    ping: (at: { x: number; y: number }, playing?: string, acting?: string) => call("POST", `${run(worldId, campaignId, runId)}/sight/pings${actAs(playing, acting)}`, Sight, { at }),
    /** F6b4a: answer "Go to …?" on a level link: go, or stay. */
    answerLink: (offer: string, go: boolean, playing?: string, acting?: string) => call("POST", `${run(worldId, campaignId, runId)}/sight/offers/${encodeURIComponent(offer)}/answer${actAs(playing, acting)}`, Sight, { go }),
    /** A roll one of the system's rules waits for: made, or dropped by the GM. */
    answerRoll: (roll: string, how: "roll" | "drop", playing?: string, acting?: string) => call("POST", `${run(worldId, campaignId, runId)}/sight/rolls/${encodeURIComponent(roll)}/${how}${actAs(playing, acting)}`, RollAnswer, {}),
    rollHealth: (characterId: string) => call("POST", `${run(worldId, campaignId, runId)}/characters/${id(characterId)}/health/roll`, Roster, {}),
    changeHealth: (characterId: string, change: ChangeHealth) => call("POST", `${run(worldId, campaignId, runId)}/characters/${id(characterId)}/health`, Roster, change),
    /** F1: the campaign version it plays, and the latest. */
    pin: () => call("GET", `${run(worldId, campaignId, runId)}/pin`, RunPin),
    /** F1: what updating to campaign version `to` would do; nothing changes. */
    previewUpdate: (to: number) => call("GET", `${run(worldId, campaignId, runId)}/rebase-preview?to=${to}`, RebasePreview),
    /** F1: updates the run to campaign version `to`, all or nothing; recorded in its history. */
    update: (to: number) => call("POST", `${run(worldId, campaignId, runId)}/rebase`, RebasePreview, { to }),
    rename: (name: string) => call("PUT", `${run(worldId, campaignId, runId)}/name`, null, { name }),
    async do(command: Command, o: { key?: string; tries?: number; pause?: (ms: number) => Promise<void> } = {}): Promise<Result<Accepted>> {
      const idempotencyKey = o.key ?? globalThis.crypto.randomUUID();
      const pause = o.pause ?? ((ms: number) => new Promise<void>((ok) => setTimeout(ok, ms)));
      const tries = o.tries ?? 4;
      for (let i = 1; ; i++) {
        const r = await call("POST", `${run(worldId, campaignId, runId)}/commands`, Accepted, { idempotencyKey, command });
        const again = !r.ok && ((r.error.error === "refused" && r.error.reason === "busy") || r.error.error === "server");
        if (!again || i >= tries) return r;
        await pause(250 * 2 ** (i - 1));
      }
    },
  });
  /**
   * A world's media library (G6), for its GM. `upload` checks the file first (its type and size, in the approved
   * wording), asks for a ticket, sends the bytes straight to object storage with progress, then registers the asset.
   * `remove` refused while something uses the asset answers `inUse` with what uses it.
   */
  const media = (worldId: string) => ({
    list: (filter: MediaFilter = {}) => {
      const q = new URLSearchParams(Object.entries(filter).filter(([, v]) => v) as [string, string][]).toString();
      return call("GET", G6_ROUTES.media(id(worldId)) + (q ? `?${q}` : ""), MediaList);
    },
    /** The sounds the world's system comes with. */
    fromSystem: () => call("GET", G6_ROUTES.systemSounds(id(worldId)), SystemSounds),
    get: (assetId: string) => call("GET", G6_ROUTES.asset(id(worldId), id(assetId)), MediaAsset),
    change: (assetId: string, change: ChangeMedia) => call("PATCH", G6_ROUTES.asset(id(worldId), id(assetId)), MediaAsset, change),
    async remove(assetId: string): Promise<Result<void> & { inUse?: MediaUser[] }> {
      const r = await call<void>("DELETE", G6_ROUTES.asset(id(worldId), id(assetId)), null);
      if (r.ok || r.error.error !== "conflict") return r;
      const used = MediaInUse.safeParse(r.error.details);
      return used.success ? { ...r, inUse: used.data.usedBy } : r;
    },
    async upload(file: { name: string; type: string; size: number; blob: Blob }, use: MediaUse, progress: (fraction: number) => void = () => {}):
      Promise<{ ok: true; value: MediaAsset } | { ok: false; error: UploadFailure }> {
      const bad = checkMediaFile(file);
      if (bad) return { ok: false, error: bad };
      const ticket = await this.ticket({ name: file.name, contentType: file.type, bytes: file.size, use });
      if (!ticket.ok) return ticket;
      const put = o.putFile ?? (!XHR() ? fetchPut(doFetch) : xhrPut);
      if (!(await put(ticket.value, file.blob, progress))) return { ok: false, error: { error: "send-failed", message: `${file.name} couldn't be sent. Try again.` } };
      return this.register(ticket.value.assetId);
    },
    /** The steps of an upload, for a caller that sends the bytes itself (the web app: from the browser). */
    ticket: (request: UploadRequest) => call("POST", G6_ROUTES.uploads(id(worldId)), UploadTicket, request),
    /** Makes a picture of what's described; it takes a while. */
    generate: (description: string) => call("POST", G6_ROUTES.generate(id(worldId)), MediaAsset, { description }),
    register: (assetId: string) => call("POST", G6_ROUTES.media(id(worldId)), MediaAsset, { assetId }),
  });
  const holdsAt = (at: string) => ({
    lists: () => call("GET", `${at}/holds`, z.array(HeldList)),
    /** World's own fields, and saving them; `revision` is 0 before the first time. */
    own: () => call("GET", `${at}/holds/own`, WorldsOwn),
    /** The conditions its system has, and how what they take is filled in. */
    /** What's in none of World's lists, as one more list with no name. */
    loose: () => call("GET", `${at}/holds/loose`, HeldList),
    asks: () => call("GET", `${at}/holds/asks`, HeldAsks),
    saveOwn: (revision: number, values: ChangeHeld["values"], /** Campaign's own fields, not World's. */ campaign = false) => call("PUT", `${at}/holds/own${campaign ? "/campaign" : ""}`, HeldThing, { values }, revision),
    add: (thing: CreateHeld) => call("POST", `${at}/holds`, HeldThing, thing),
    save: (loaded: { id: string; revision: number }, values: ChangeHeld["values"]) => call("PATCH", `${at}/holds/${id(loaded.id)}`, HeldThing, { values }, loaded.revision),
    /** Puts something on a level by its token, or with `on` null takes it off the one it's on. */
    putOn: (thing: string, on: PutOn) => call("PUT", `${at}/holds/${id(thing)}/on`, IsOn, { on }),
    /** Puts something to find on a level: a new one, or one the world has. */
    place: (level: string, find: PlaceFind) => call("POST", `${at}/holds/${id(level)}/placements`, PlacedFind, find),
    /** Has a discovery grant something: a new one, or one the world has. */
    grant: (discovery: string, grant: AddGrant) => call("POST", `${at}/holds/${id(discovery)}/grants`, AddedGrant, grant),
    /** A level's picture is this far across: what's drawn on it stays where it is on the picture. */
    scale: (loaded: { id: string; revision: number }, across: number) => call("PUT", `${at}/holds/${id(loaded.id)}/scale`, z.array(HeldThing), { across }, loaded.revision),
    remove: (loaded: { id: string; revision: number }) => call("DELETE", `${at}/holds/${id(loaded.id)}`, null, undefined, loaded.revision),
  });
  const world = (worldId: string) => ({
    ...drafts({ worldId, campaignId: null }),
    media: media(worldId),
    publish: (note?: string | null) => call("POST", `/worlds/${id(worldId)}/versions`, Version, { note: note || null }),
    rename: (name: string) => call("PUT", `/worlds/${id(worldId)}/name`, null, { name }),
    versions: () => call("GET", `/worlds/${id(worldId)}/versions`, z.array(Version)),
    /** U3: how many of each thing the world holds, by navigation item. */
    counts: () => call("GET", `/worlds/${id(worldId)}/counts`, AreaCounts),
    /** W1: World home: the world, its system, what it holds and what a first campaign still needs. */
    home: () => call("GET", `/worlds/${id(worldId)}/home`, WorldHome),
    /** Opening a world starts it: its own rules hear that it's ready. */
    start: () => call("POST", `/worlds/${id(worldId)}/start`, WorldStarted),
    /** What the world holds, as its system's World entity says: each list, what can go in it and what's in it. */
    holds: holdsAt(`/worlds/${id(worldId)}`),
    /** V3b: what the GM chooses from (damage types, durations, what modifiers change), from the world's system. */
    lists: () => call("GET", `/worlds/${id(worldId)}/home/lists`, WorldLists),
    campaigns: () => call("GET", `/worlds/${id(worldId)}/campaigns`, z.array(CampaignCard)),
    newCampaign: (name: string) => call("POST", `/worlds/${id(worldId)}/campaigns`, CampaignCard, { name }),
    campaign: (campaignId: string) => ({
      ...drafts({ worldId, campaignId }),
      /** The campaign's own copy of what the world holds, and what its rules make of it. */
      holds: holdsAt(`/worlds/${id(worldId)}/campaigns/${id(campaignId)}`),
      start: () => call("POST", `/worlds/${id(worldId)}/campaigns/${id(campaignId)}/start`, WorldStarted),
      updateToLatest: () => call("POST", `/worlds/${id(worldId)}/campaigns/${id(campaignId)}/pin`, CampaignCard),
      /** F1: the campaign's own versions, newest first, and publishing the next. */
      versions: () => call("GET", `/worlds/${id(worldId)}/campaigns/${id(campaignId)}/versions`, z.array(CampaignVersion)),
      /** U3: how many of each thing the campaign holds, by navigation item. */
      counts: () => call("GET", `/worlds/${id(worldId)}/campaigns/${id(campaignId)}/counts`, AreaCounts),
      publish: (note?: string | null) => call("POST", `/worlds/${id(worldId)}/campaigns/${id(campaignId)}/versions`, CampaignVersion, { note: note || null }),
      /** F1: what moving the world pin to world version `to` would do; nothing changes. */
      previewUpdate: (to: number) => call("GET", `/worlds/${id(worldId)}/campaigns/${id(campaignId)}/rebase-preview?to=${to}`, RebasePreview),
      update: (to: number) => call("POST", `/worlds/${id(worldId)}/campaigns/${id(campaignId)}/rebase`, RebasePreview, { to }),
      rename: (name: string) => call("PUT", `/worlds/${id(worldId)}/campaigns/${id(campaignId)}/name`, null, { name }),
      runs: () => call("GET", `/worlds/${id(worldId)}/campaigns/${id(campaignId)}/runs`, z.array(RunCard)),
      newRun: (name: string) => call("POST", `/worlds/${id(worldId)}/campaigns/${id(campaignId)}/runs`, RunView, { name }),
      run: (runId: string) => playing(worldId, campaignId, runId),
    }),
  });
  return {
    world,
    me: () => call("GET", "/me", Me),
    /** SYS2: the game system the API runs: its attributes and skills. */
    system: () => call("GET", "/system", SystemSummary),
    /** W1: the shared systems a new world can be played on. */
    systems: () => call("GET", "/systems", z.array(SharedSystem)),
    /** V1: a system designer's own systems. */
    designer: {
      /** The sounds a system comes with, and a place to upload another. */
      sounds: (systemId: string) => call("GET", G6_ROUTES.sounds(id(systemId)), SystemSounds),
      soundTicket: (systemId: string, request: UploadRequest) => call("POST", G6_ROUTES.sounds(id(systemId)), UploadTicket, request),
      saveDiagram: (systemId: string, diagram: Diagram, revision: number) => call("PUT", `/systems/${id(systemId)}/diagram`, SystemView, { diagram, revision }),
      /** A condition made (no id) or changed, removed, or tried on an example without saving. */
      saveCondition: (systemId: string, condition: ConditionDraft, revision: number, conditionId?: string) => call(conditionId ? "PUT" : "POST", `/systems/${id(systemId)}/conditions${conditionId ? `/${id(conditionId)}` : ""}`, SystemView, { condition, revision }),
      removeCondition: (systemId: string, conditionId: string, revision: number) => call("POST", `/systems/${id(systemId)}/conditions/${id(conditionId)}/remove`, SystemView, { revision }),
      /** The same three for a filter. */
      saveFilter: (systemId: string, filter: FilterDraft, revision: number, filterId?: string) => call(filterId ? "PUT" : "POST", `/systems/${id(systemId)}/filters${filterId ? `/${id(filterId)}` : ""}`, SystemView, { filter, revision }),
      removeFilter: (systemId: string, filterId: string, revision: number) => call("POST", `/systems/${id(systemId)}/filters/${id(filterId)}/remove`, SystemView, { revision }),
      /** A drawn formula made (no id) or changed, or removed. */
      saveFormula: (systemId: string, formula: FormulaDraft, revision: number, formulaId?: string) => call(formulaId ? "PUT" : "POST", `/systems/${id(systemId)}/formulas${formulaId ? `/${id(formulaId)}` : ""}`, SystemView, { formula, revision }),
      removeFormula: (systemId: string, formulaId: string, revision: number) => call("POST", `/systems/${id(systemId)}/formulas/${id(formulaId)}/remove`, SystemView, { revision }),
      tryFilter: (systemId: string, body: TryFilter) => call("POST", `/systems/${id(systemId)}/filters/try`, FilterResult, body),
      tryCondition: (systemId: string, body: TryCondition) => call("POST", `/systems/${id(systemId)}/conditions/try`, ConditionResult, body),
      mine: () => call("GET", "/systems/mine", z.array(MySystem)),
      startingPoints: () => call("GET", "/systems/starting-points", z.array(StartingPoint)),
      create: (body: CreateSystem) => call("POST", "/systems", SystemView, body),
      system: (systemId: string) => call("GET", `/systems/${id(systemId)}`, SystemView),
      rename: (systemId: string, name: string, revision: number) => call("PATCH", `/systems/${id(systemId)}`, SystemView, { name, revision }),
      setAttributes: (systemId: string, attributes: string[], revision: number) => call("PUT", `/systems/${id(systemId)}/attributes`, SystemView, { attributes, revision }),
      /** V3b: a list's values in order (damage types now); refused while a value that's gone is in use. */
      setList: (systemId: string, list: string, values: string[], revision: number) => call("PUT", `/systems/${id(systemId)}/lists/${id(list)}`, SystemView, { values, revision }),
      /** V4a: imperial or metric, and one token's space in the system's unit. */
      setMeasurement: (systemId: string, measures: "imperial" | "metric", revision: number) => call("PUT", `/systems/${id(systemId)}/measurement`, SystemView, { measures, revision }),
      setTokenSpace: (systemId: string, value: number, revision: number) => call("PUT", `/systems/${id(systemId)}/token-space`, SystemView, { value, revision }),
      /** V3: a kind of my own, its data, and what can happen to it. */
      addKind: (systemId: string, name: string, revision: number) => call("POST", `/systems/${id(systemId)}/kinds`, SystemView, { name, revision }),
      setFields: (systemId: string, kind: string, fields: FieldIn[], revision: number) => call("PUT", `/systems/${id(systemId)}/kinds/${id(kind)}/fields`, SystemView, { fields, revision }),
      addEvent: (systemId: string, event: EventIn, revision: number) => call("POST", `/systems/${id(systemId)}/events`, SystemView, { event, revision }),
      setPhrase: (systemId: string, event: string, phrase: string, revision: number) => call("PUT", `/systems/${id(systemId)}/events/${id(event)}/phrase`, SystemView, { phrase, revision }),
      /** V2: a rule from a sentence, its examples (run on every save), and the sandbox. */
      ruleStart: (systemId: string, when: string, who: string) => call("GET", `/systems/${id(systemId)}/write?when=${encodeURIComponent(when)}&who=${encodeURIComponent(who)}`, RuleStart),
      rule: (systemId: string, rule: string) => call("GET", `/systems/${id(systemId)}/rules/${id(rule)}`, RuleView),
      newRule: (systemId: string, sentence: Sentence, revision: number) => call("POST", `/systems/${id(systemId)}/rules`, RuleView, { sentence, revision }),
      saveRule: (systemId: string, rule: string, sentence: Sentence, revision: number) => call("PUT", `/systems/${id(systemId)}/rules/${id(rule)}`, RuleView, { sentence, revision }),
      addExample: (systemId: string, rule: string, example: Example, revision: number) => call("POST", `/systems/${id(systemId)}/rules/${id(rule)}/examples`, RuleView, { example, revision }),
      changeExample: (systemId: string, rule: string, n: number, example: Example, revision: number) => call("PUT", `/systems/${id(systemId)}/rules/${id(rule)}/examples/${n}`, RuleView, { example, revision }),
      happen: (systemId: string, body: Happen) => call("POST", `/systems/${id(systemId)}/sandbox/happen`, Happened, body),
    },
    /** F1: the GM's worlds, campaigns and runs, by name, the last opened marked. */
    dashboard: () => call("GET", "/dashboard", Dashboard),
    /** F1: tells the server what the screen just opened (for "Last opened"). */
    opened: (o: Opened) => call("PUT", "/me/opened", null, o),
    setMyName: (name: string) => call("PUT", "/me/name", Me, { name }),
    /** F3c1: the campaigns the signed-in person is invited to or has joined, in any world; joining one. */
    myCampaigns: () => call("GET", "/me/campaigns", MyCampaigns),
    /** F6a1a: the player's Tavern: their characters in every world, and the run each is in. */
    myTavern: () => call("GET", "/me/campaigns/tavern", MyTavern),
    /** F6P1: the sessions open or under way in the runs their characters are in (for the join prompt and home page). */
    mySessions: () => call("GET", "/me/campaigns/sessions", MySessions),
    joinCampaign: (campaignId: string) => call("POST", `/me/campaigns/${id(campaignId)}/join`, MyCampaigns, {}),
    createWorld: (world: CreateWorld) => call("POST", "/worlds", WorldSummary, world),
    campaigns: (worldId: string) => call("GET", `/worlds/${id(worldId)}/campaigns`, z.array(CampaignSummary)),
    invite: (invitation: CreateInvitation) => call("POST", "/invitations", Invitation, invitation),
    invitations: () => call("GET", "/invitations", z.array(Invitation)),
    revokeInvitation: (invitationId: string) => call("DELETE", `/invitations/${id(invitationId)}`, null),
    users: () => call("GET", "/admin/users", Users),
    grant: (userId: string, role: Role) => call("PUT", `/admin/users/${id(userId)}/roles/${role}`, UserRow),
    revoke: (userId: string, role: Role) => call("DELETE", `/admin/users/${id(userId)}/roles/${role}`, UserRow),
    spectators: (w: string, c: string, r: string) => call("GET", `${run(w, c, r)}/spectators`, Spectators),
    /** F6a1b: invites someone by email to watch the run. */
    inviteWatcher: (w: string, c: string, r: string, who: InviteWatcher) => call("POST", `${run(w, c, r)}/spectators/invite`, z.object({ sent: z.boolean() }), who),
    admitSpectator: (w: string, c: string, r: string, userId: string) => call("PUT", `${run(w, c, r)}/spectators/${id(userId)}`, null),
    dismissSpectator: (w: string, c: string, r: string, userId: string) => call("DELETE", `${run(w, c, r)}/spectators/${id(userId)}`, null),
  };
}
export type WanderlustClient = ReturnType<typeof wanderlustClient>;

export { live, type Live, type LiveOptions, type LiveState } from "./live.ts";
