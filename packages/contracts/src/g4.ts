import { z } from "zod";
import { ScopeRef } from "./g3.ts";
import { LightEffect } from "./f4c.ts";

/**
 * G4's API contracts: a run's commands (G0e API-12), its views (API-15, API-16), its room on the socket (API-17) and
 * playback (API-19), on G4's thin slice of play: sessions, the clock, the GM's rolls and corrections (g4-tasks.md).
 * Tier 2's slices add command types, log entries and view fields to these same shapes. Zod only.
 */
const Id = z.uuid();
const When = z.iso.datetime();

/** A run stream's position: 1, 2, 3… with no gaps; 0 before anything (EV3). */
export const Position = z.number().int().nonnegative();
export type Position = z.infer<typeof Position>;

/** Game time in seconds from the start of day 1 (G0d D3; so 52200 is "Day 1, 14:30"). */
export const GameTime = z.number().int().nonnegative();
export type GameTime = z.infer<typeof GameTime>;

/** Who may see a roll or a correction: everyone in the run, or the GM only (EV12; witnesses per character: F3/F6). */
export const Visibility = z.enum(["open", "gm"]);
export type Visibility = z.infer<typeof Visibility>;

export const RunStatus = z.enum(["not-started", "in-session", "between-sessions", "ended"]);
export type RunStatus = z.infer<typeof RunStatus>;

// ---- Commands (API-12) ----

/** A dice expression: dice and numbers added or taken away, such as `2d6+1` or `d20-1+1d4`. Checked by the rules. */
export const DiceExpression = z.string().trim().min(1).max(60);

/** G4's commands, all the GM's, acting as no actor (EV28). Tier 2 adds the rest of G0c section 13. */
export const Command = z.discriminatedUnion("type", [
  z.object({ type: z.literal("begin-session") }),
  /** F6a2: opens the next session's lobby, where players check in. F6P2: ends a running session first, with its summary. */
  z.object({ type: z.literal("open-session"), summary: z.string().trim().max(4000).optional() }),
  z.object({ type: z.literal("advance-clock"), minutes: z.number().int().min(1).max(60 * 24 * 365) }),
  z.object({ type: z.literal("roll"), expression: DiceExpression, visibility: Visibility }),
  z.object({ type: z.literal("correct"), note: z.string().trim().min(1).max(2000), visibility: Visibility }),
  z.object({ type: z.literal("end-session"), summary: z.string().trim().max(4000) }),
  z.object({ type: z.literal("end-run") }),
]);
export type Command = z.infer<typeof Command>;
export type CommandType = Command["type"];

/** What's sent: the command, the client's key for it (a retry sends the same key: EV9), and optionally the position the
 * client last saw (EV3; without it the command is decided against the latest state). */
export const CommandRequest = z.object({
  idempotencyKey: z.string().min(8).max(100),
  expectedPosition: Position.optional(),
  command: Command,
});
export type CommandRequest = z.infer<typeof CommandRequest>;

/** Accepted: the run's position after it and how many events it recorded. The changes themselves come as updates. A
 * repeated key answers the first result again, with `repeated`. */
export const Accepted = z.object({ position: Position, events: z.number().int().nonnegative(), repeated: z.boolean() });
export type Accepted = z.infer<typeof Accepted>;

/** Why a command was refused (422 `refused`, with the screen's sentence in `message`). `busy` is the queue's (EV8a). */
export const RunRefusal = z.enum([
  "not-dice",
  "session-in-progress",
  "no-session",
  "run-ended",
  "stale",
  "busy",
]);
export type RunRefusal = z.infer<typeof RunRefusal>;

// ---- Views (API-15, API-16) ----

/** One die rolled: how many sides it has and the value it rolled. */
export const Die = z.object({ sides: z.number().int().min(2).max(1000), rolled: z.number().int().min(1) });

/** A line of the run's log, in the model's terms; the screen words it. `by` is who gave it, as the viewer may know. */
export const LogEntry = z.object({
  position: Position,
  at: When,
  gameTime: GameTime,
  by: z.string().nullable(),
  visibility: Visibility,
  what: z.discriminatedUnion("type", [
    z.object({ type: z.literal("run-created"), name: z.string() }),
    z.object({ type: z.literal("session-begun"), session: z.number().int().min(1) }),
    z.object({ type: z.literal("clock-advanced"), seconds: z.number().int().min(1), to: GameTime }),
    z.object({
      type: z.literal("rolled"),
      expression: z.string(),
      /** Each die in the order the expression names them, with its sign. */
      dice: z.array(Die.extend({ sign: z.union([z.literal(1), z.literal(-1)]) })),
      modifier: z.number().int(),
      total: z.number().int(),
    }),
    z.object({ type: z.literal("corrected"), note: z.string() }),
    z.object({ type: z.literal("session-ended"), session: z.number().int().min(1), summary: z.string() }),
    z.object({ type: z.literal("run-ended") }),
    /** F1: the run's campaign pin moved (GM only), with how many conflicts kept the run's own value. */
    z.object({ type: z.literal("rebased"), from: z.number().int().positive().nullable(), to: z.number().int().positive(), conflicts: z.number().int().nonnegative() }),
    /** F3d: a character made or changed in the run, or given back to the campaign's (GM only). */
    z.object({ type: z.literal("character"), how: z.enum(["made", "changed", "given-back"]), name: z.string().nullable() }),
    /** F5a: a discovery the GM made, changed or removed in the run. */
    z.object({ type: z.literal("discovery"), how: z.enum(["made", "changed", "removed"]), name: z.string() }),
    z.object({ type: z.literal("objective"), how: z.enum(["made", "changed", "removed"]), name: z.string() }),
    /** F5e: a discovery revealed or retracted, an objective assigned or settled; `count` the characters. */
    z.object({ type: z.literal("reveal"), how: z.enum(["revealed", "retracted"]), name: z.string(), count: z.number() }),
    z.object({ type: z.literal("party"), how: z.enum(["joined", "left"]), name: z.string(), taken: z.boolean() }),
    z.object({ type: z.literal("moved"), name: z.string(), feet: z.number().nonnegative(), put: z.boolean().default(false), short: z.enum(["limit", "near"]).optional() }),
    /** An action someone chose: what was chosen for it, and how it ended, after how many seconds and feet. */
    /** A value of something on the map, or of something it has, that a rule changed: what it was and what it is. */
    z.object({ type: z.literal("thing"), name: z.string(), what: z.string(), from: z.string(), to: z.string() }),
    z.object({ type: z.literal("value"), name: z.string(), what: z.string(), from: z.union([z.number(), z.boolean()]).nullable(), to: z.union([z.number(), z.boolean()]) }),
    /** A roll one of the rules requested: asked, made, or dropped. The dice aren't the GM's to see. */
    z.object({ type: z.literal("rule-roll"), how: z.enum(["asked", "rolled", "dropped"]), name: z.string(), label: z.string(), formula: z.string(), total: z.number().nullable() }),
    z.object({ type: z.literal("encounter"), how: z.enum(["started", "ended", "order", "planned", "ready", "unready", "round", "second", "tied", "decided", "over"]), round: z.number(), name: z.string(), words: z.array(z.string()), order: z.number().nullable(), /** What they both wanted. */ over: z.string().optional() }),
    z.object({ type: z.literal("action"), name: z.string(), what: z.string(), how: z.enum(["started", "second", "completed", "interrupted", "abandoned"]), gave: z.array(z.string()), seconds: z.number().nonnegative(), feet: z.number().nonnegative() }),
    /** F6b3: a walk held for the GM (why), and how the GM settled it. */
    z.object({ type: z.literal("held"), name: z.string(), cause: z.object({ kind: z.enum(["trigger", "hazard", "link", "seen"]), name: z.string() }) }),
    /** F6P6: a trigger or hazard went off as someone walked (the GM's log). */
    z.object({ type: z.literal("went-off"), name: z.string(), kind: z.enum(["trigger", "hazard"]), what: z.string() }),
    z.object({ type: z.literal("settled"), name: z.string(), how: z.enum(["carry-on", "stop", "step-in"]), note: z.string() }),
    /** F6b4a: a level link reached ("Go to …?" asked), and the answer: went to the level, or stayed. */
    /** F6b4b: someone pinged a spot. */
    z.object({ type: z.literal("pinged"), name: z.string() }),
    z.object({ type: z.literal("level-link"), name: z.string(), how: z.enum(["reached", "went", "stayed"]), to: z.string() }),
    /** F6a2: a session's lobby opened, and each player's attendance (null: undone). */
    z.object({ type: z.literal("session-opened"), session: z.number().int().min(1) }),
    z.object({ type: z.literal("attended"), name: z.string(), how: z.enum(["here", "played-for", "kept-out"]).nullable() }),
    z.object({ type: z.literal("check"), name: z.string(), roll: z.string(), total: z.number(), revealed: z.boolean() }),
    /** F6c3: a hazard landed on a walker: its save, the damage, down. */
    z.object({ type: z.literal("hazard"), name: z.string(), what: z.string(), dormant: z.boolean(), save: z.object({ attribute: z.string(), total: z.number(), dc: z.number(), saved: z.boolean() }).nullable(), amount: z.number(), down: z.boolean() }),
    /** F6c1: a roll asked of a character (asked, rolled, closed); `total` once rolled. */
    z.object({ type: z.literal("roll"), how: z.enum(["asked", "rolled", "closed"]), name: z.string(), roll: z.string(), blind: z.boolean(), total: z.number().nullable() }),
    z.object({ type: z.literal("objective-state"), how: z.enum(["assigned", "succeeded", "failed"]), name: z.string() }),
    /** F4e: the run's tokens set out from the placements and the party's start, when it's made or updated (GM only). */
    z.object({ type: z.literal("tokens"), why: z.enum(["made", "updated", "joined", "left", "placed"]), count: z.number().int().nonnegative(), name: z.string().default("") }),
    /** What one of the system's rules published, in the system's words. */
    z.object({ type: z.literal("rule"), words: z.string() }),
    z.object({ type: z.literal("health"), name: z.string(), how: z.enum(["rolled", "damage", "heal", "temporary", "restore"]), amount: z.number(), current: z.number(), temporary: z.number(), rolls: z.array(z.number()) }),
  ]),
});
export type LogEntry = z.infer<typeof LogEntry>;

/** The run's state as screens show it: the part an update replaces whole. */
export const RunState = z.object({
  status: RunStatus,
  /** The session in progress, or the last one held; 0 before the first. */
  session: z.number().int().nonnegative(),
  gameTime: GameTime,
  /** F6a2: the next session's lobby while open, then who attended the session in progress; null between them. */
  lobby: z.object({
    session: z.number().int().min(1), open: z.boolean(),
    who: z.array(z.object({ userId: z.string(), name: z.string(), how: z.enum(["here", "played-for", "kept-out"]) })),
  }).nullable().optional(),
});
export type RunState = z.infer<typeof RunState>;

/** A run as a card in the campaign's Runs tab. The image follows Loren's rule (g4-tasks.md); null until F4/F6. */
export const RunCard = z.object({ id: Id, name: z.string(), state: RunState, image: z.string().nullable() });
export type RunCard = z.infer<typeof RunCard>;

/** The run page's view, for its viewer, at a position (API-16): the log newest first, GM-only lines only for the GM. */
export const RunView = z.object({
  id: Id,
  scope: ScopeRef,
  name: z.string(),
  viewer: z.enum(["gm", "player", "spectator"]),
  position: Position,
  state: RunState,
  log: z.array(LogEntry),
});
export type RunView = z.infer<typeof RunView>;

export const CreateRun = z.object({ name: z.string().trim().min(1).max(120) });
export type CreateRun = z.infer<typeof CreateRun>;

// ---- The run's room (API-17) ----

export const RunAddress = ScopeRef.extend({ runId: Id });
export type RunAddress = z.infer<typeof RunAddress>;

/** Joining a run's room: from `since`, the position the screen's view reflects. */
export const RunJoin = RunAddress.extend({ since: Position });
export type RunJoin = z.infer<typeof RunJoin>;
export const RunJoined = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true) }),
  z.object({ ok: z.literal(false), error: z.enum(["not-found", "forbidden", "unauthenticated"]) }),
]);
export type RunJoined = z.infer<typeof RunJoined>;

/** What a screen receives (EV23): the state after a commit and the log lines it added that the viewer may see, or a
 * whole fresh view when what it missed is older than the server replays (API-17). Never events. */
export const RunUpdate = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("changes"), runId: Id, position: Position, state: RunState, added: z.array(LogEntry) }),
  z.object({ kind: z.literal("fresh"), runId: Id, view: RunView }),
]);
export type RunUpdate = z.infer<typeof RunUpdate>;

// ---- Playback (API-19) ----

/** A span to play back: one session, the last one held, or the whole run. */
export const PlaybackSpan = z.discriminatedUnion("of", [
  z.object({ of: z.literal("session"), session: z.number().int().min(1) }),
  z.object({ of: z.literal("last-session") }),
  z.object({ of: z.literal("whole-run") }),
]);
export type PlaybackSpan = z.infer<typeof PlaybackSpan>;

/** As it happened (quiet gaps over ten seconds shortened to two), faster, or a step at a time. */
export const Pace = z.enum(["as-it-happened", "4x", "16x", "step"]);
export type Pace = z.infer<typeof Pace>;

export const PlaybackStart = RunAddress.extend({ span: PlaybackSpan, pace: Pace });
export type PlaybackStart = z.infer<typeof PlaybackStart>;
export const PlaybackStarted = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), playbackId: Id, total: z.number().int().nonnegative(), state: RunState }),
  z.object({ ok: z.literal(false), error: z.enum(["not-found", "forbidden", "unauthenticated", "nothing-to-play"]) }),
]);
export type PlaybackStarted = z.infer<typeof PlaybackStarted>;

export const PlaybackControl = z.discriminatedUnion("action", [
  z.object({ playbackId: Id, action: z.literal("pause") }),
  z.object({ playbackId: Id, action: z.literal("resume") }),
  z.object({ playbackId: Id, action: z.literal("step") }),
  z.object({ playbackId: Id, action: z.literal("pace"), pace: Pace }),
  z.object({ playbackId: Id, action: z.literal("stop") }),
]);
export type PlaybackControl = z.infer<typeof PlaybackControl>;

/** One moment of the film: the state then and the line it adds (`index` of `total`), filtered as live play is. */
export const PlaybackFrame = z.object({
  playbackId: Id,
  index: z.number().int().min(1),
  total: z.number().int().min(1),
  state: RunState,
  entry: LogEntry,
});
export type PlaybackFrame = z.infer<typeof PlaybackFrame>;
export const PlaybackEnded = z.object({ playbackId: Id, reason: z.enum(["finished", "stopped"]) });
export type PlaybackEnded = z.infer<typeof PlaybackEnded>;

/** Sent to an account's open screens when a GM lets them watch a run (G4, Loren 2026-12-11: a Watch now / Later banner). */
export const WatchInvite = RunAddress.extend({ runName: z.string(), by: z.string() });
export type WatchInvite = z.infer<typeof WatchInvite>;

export const RUN_EVENTS = {
  invited: "run.invited",
  join: "run.join",
  update: "run.update",
  playbackStart: "playback.start",
  playbackControl: "playback.control",
  playbackFrame: "playback.frame",
  playbackEnded: "playback.ended",
} as const;

const run = "/worlds/:w/campaigns/:c/runs";

/** Every G4 call. Commands need the run's GM and are refused while acting as a character; views and the room are for
 * the GM and the run's admitted spectators (G2). */
export const G4_ROUTES = {
  runs: { method: "GET", path: run, body: null, answer: z.array(RunCard) },
  createRun: { method: "POST", path: run, body: CreateRun, answer: RunView },
  view: { method: "GET", path: `${run}/:r`, body: null, answer: RunView },
  command: { method: "POST", path: `${run}/:r/commands`, body: CommandRequest, answer: Accepted },
} as const;

/** "Day 1, 14:30" from game time: the wording every screen uses. */
export const gameClock = (t: GameTime): string => {
  const day = Math.floor(t / 86400) + 1;
  const m = Math.floor((t % 86400) / 60);
  return `Day ${day}, ${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** F6b1: what a viewer sees of the run's map (the API's sight): tokens, a player's sight, and the level shown. */
const Pt = z.object({ x: z.number(), y: z.number() });
const HoldCause = z.object({ kind: z.enum(["trigger", "hazard", "link", "seen"]), name: z.string() });
/** W3b: a light on the play map: what the drawing needs, and the area it lights past walls (feet). */
export const PlayLight = z.object({ id: z.string(), kind: z.enum(["point", "cone"]), at: Pt, radius: z.number(), angle: z.number(), spread: z.number(), falloff: z.number(),
  colour: z.string(), on: z.boolean(), effects: z.array(LightEffect), area: z.array(Pt) });
export type PlayLight = z.infer<typeof PlayLight>;

export const Sight = z.object({
  tokens: z.array(z.object({ id: z.string(), level: z.string(), at: Pt, name: z.string(), of: z.object({ kind: z.enum(["creature", "character"]), id: z.string() }), from: z.enum(["placement", "party"]),
    /** F6b2: the route of its last walk and its pace, for screens to play; position: the run event that moved it. */
    walk: z.object({ path: z.array(Pt), feetPerSecond: z.number(), position: z.number(),
      /** F6P6 (the old replay): for a player, another token's walk only where their character sees it: `skip` feet walked
       * out of sight before `path` starts, `seen` the stretches (feet along `path`) in sight (null: all of it), and
       * `gone` when it ends out of sight (then `at` is where it was last seen, and it isn't shown once the walk ends). */
      skip: z.number().default(0), seen: z.array(z.tuple([z.number(), z.number()])).nullable().default(null), gone: z.boolean().default(false) }).nullable() })),
  /** A player's: walk is what their character saw at each step of its last walk (the fog clears as it gets there). */
  sight: z.object({ token: z.string(), level: z.string(), at: Pt, polygon: z.array(Pt), walk: z.array(z.object({ at: Pt, polygon: z.array(Pt) })).nullable(),
    /** F6P5: the player's character's speeds, ft/s (the Move and Run tiles). */
    speeds: z.object({ walking: z.number(), running: z.number() }).nullable().default(null),
    /** The world's own system: what this character can declare and what's asked for each (a token clicked, a spot
     * clicked, one of the options, or a value typed), or why it can't be yet. */
    declares: z.array(z.object({ event: z.string(), words: z.string(), problem: z.string().nullable(),
      asks: z.array(z.object({ name: z.string(), label: z.string(), token: z.boolean(), spot: z.boolean(), options: z.array(z.object({ id: z.string(), name: z.string() })), type: z.enum(["int", "text"]).nullable() })) })).default([]),
    /** The system's rules say how it moves, so there's no plain Move or Run. */
    ruled: z.boolean().default(false) }).nullable(),
  /** The actions active now, by who's doing them: how many seconds each has had, of the most it lasts. */
  /** The rolls the rules wait for that are this person's to make; the GM has everyone's (`yours` false: someone else's). */
  rolls: z.array(z.object({ id: z.string(), name: z.string(), label: z.string(), formula: z.string(), yours: z.boolean() })).default([]),
  /** The encounter everyone is in: its round, who's ready, and what whoever this is plans for it. */
  encounter: z.object({
    round: z.number(), seconds: z.number(), /** The second being played, or nothing while everyone plans. */ second: z.number().nullable(), waits: z.boolean(),
    /** The GM is deciding who goes first of those who want the same thing at once; what it's about, for the GM. */
    deciding: z.boolean().default(false), tie: z.object({ id: z.string(), over: z.string(), who: z.array(z.object({ token: z.string(), name: z.string(), words: z.string() })) }).nullable().default(null),
    who: z.array(z.object({ token: z.string(), name: z.string(), ready: z.boolean(), planned: z.number(), mine: z.boolean(), order: z.number().nullable() })),
    plan: z.array(z.object({ id: z.string(), words: z.string(), gave: z.array(z.string()), from: z.number(), seconds: z.number(), fits: z.boolean() })),
  }).nullable().default(null),
  doing: z.array(z.object({ token: z.string(), words: z.string(), second: z.number(), seconds: z.number() })).default([]),
  /** F6b2: the GM watching as a character: its name. */
  watching: z.string().nullable(),
  /** F6P8 (the old app): the GM acting as a token: a creature they play (through its eyes), or a present player's
   * character they watch (look, don't touch); playAs: that player's id when the GM plays for them (Play as). */
  acting: z.object({ token: z.string(), name: z.string(), how: z.enum(["playing", "watching"]), playAs: z.string().nullable() }).nullable().default(null),
  /** F6P9 (the old app): for the GM in a session, the party's start area and the players' characters still to place. */
  place: z.object({ level: z.string(), a: Pt, b: Pt, who: z.array(z.object({ character: z.string(), name: z.string(), player: z.string() })) }).nullable().default(null),
  level: z.object({ id: z.string(), name: z.string(), background: z.string(), walls: z.array(z.object({ a: Pt, b: Pt, door: z.boolean(), open: z.boolean() })),
    /** F6P4 (the old play map): the level's map image, to its scale (image pixels per foot), and its tiles, in feet. */
    map: z.object({ url: z.string(), pixelsPerFoot: z.number() }).nullable().default(null),
    tiles: z.array(z.object({ url: z.string(), x: z.number(), y: z.number(), width: z.number(), height: z.number(), rotation: z.number() })).default([]),
    /** W3b: the level's overall light and its lights, with their flicker and the area each lights past walls, to draw. */
    illumination: z.number().default(1),
    lights: z.array(PlayLight).default([]),
  }).nullable(),
  /**
   * F6b3: walks held for the GM, in the order they happened: the GM gets every one with its cause, a player only their
   * own character's, without it (a hidden trap stays hidden).
   */
  holds: z.array(z.object({ id: z.string(), token: z.string(), name: z.string(), at: Pt, cause: HoldCause.nullable() })),
  /** F6b4a: "Go to …?" offers not answered yet: a player gets their own character's, the GM every one. `to` is the level's name. */
  offers: z.array(z.object({ id: z.string(), token: z.string(), name: z.string(), to: z.string(), party: z.boolean() })),
  /**
   * F6b4b: pings on the level shown from the last few seconds: who (and whether it's the GM, or the viewer's own),
   * where, and how many milliseconds ago.
   */
  pings: z.array(z.object({ id: z.string(), name: z.string(), gm: z.boolean(), mine: z.boolean(), at: Pt, ago: z.number() })),
});
export type Sight = z.infer<typeof Sight>;
/** What there is while a campaign is played, as whoever looks may see it, and the commands they can give each now. */
export const LiveView = z.object({ things: z.array(z.object({ id: z.string(), token: z.string().nullable(), name: z.string(), what: z.string(),
  values: z.array(z.object({ name: z.string(), words: z.string() })),
  commands: z.array(z.object({ id: z.string(), name: z.string(), asks: z.array(z.object({ name: z.string(), label: z.string(), many: z.boolean(), type: z.enum(["number", "text"]).nullable(), options: z.array(z.object({ id: z.string(), name: z.string() })), problem: z.string().nullable() })) })) })),
  /** For the GM: what the rules couldn't finish as the world started or someone joined. */
  problems: z.array(z.string()) });
export type LiveView = z.infer<typeof LiveView>;
/** A world that was just started: what it holds now, when the system says what a world is; and why its rules couldn't finish. */
const Started = z.object({ name: z.string(), what: z.string(), values: z.array(z.object({ name: z.string(), words: z.string() })) });
export const WorldStarted = z.object({ world: Started.nullable(), /** The campaign, when it's a campaign's copy of the world. */ campaign: Started.nullable(), problem: z.string().nullable() });
export type WorldStarted = z.infer<typeof WorldStarted>;
export const GiveCommand = z.object({ on: z.string().min(1).max(200), command: z.string().min(1).max(200), given: z.record(z.string(), z.union([z.number().finite(), z.string().max(2000), z.array(z.string().max(200)).max(200)])) });
export type GiveCommand = z.infer<typeof GiveCommand>;
/** A player declares one of the system's events: what was given for each thing it asks. */
export const Declare = z.object({ event: z.string().min(1).max(200),
  given: z.record(z.string(), z.union([z.object({ token: z.string() }).strict(), z.object({ spot: Pt }).strict(), z.object({ option: z.string() }).strict(), z.number().finite(), z.string().max(2000)])) });
export type Declare = z.infer<typeof Declare>;
export type Declarable = NonNullable<Sight["sight"]>["declares"][number];
/** F6b3: how the GM settles a held walk. */
export const SettleHold = z.object({ how: z.enum(["carry-on", "stop", "step-in"]), note: z.string().trim().max(2000).default("") });
export type SettleHold = z.infer<typeof SettleHold>;
/** F6b4b: a spot to ping, in feet. */
export const PingAt = z.object({ at: z.object({ x: z.number().finite(), y: z.number().finite() }) });
export type PingAt = z.infer<typeof PingAt>;
/** F6b4a: the answer to "Go to …?". */
export const AnswerLink = z.object({ go: z.boolean() });
export type AnswerLink = z.infer<typeof AnswerLink>;

/** F6P3 (the old app's Sessions page): a session of a run, for its GM: when it started, began and ended, and its summary. */
export const RunSession = z.object({
  session: z.number(), startedAt: z.string(), beganAt: z.string().nullable(), endedAt: z.string().nullable(),
  /** Game time when it started (seconds), for "began at". */
  gameTime: z.number(),
  sections: z.array(z.object({ heading: z.string(), lines: z.array(z.string()) })),
  /** The GM's words (and, for a session ended before F6P3, the whole one-line summary). */
  notes: z.string(),
});
export type RunSession = z.infer<typeof RunSession>;
export const RunSessions = z.object({ sessions: z.array(RunSession) });
export type RunSessions = z.infer<typeof RunSessions>;

/** A roll that was just made, for whoever made it: each term with its dice, and the total. */
export const RollDone = z.object({ name: z.string(), label: z.string(), formula: z.string(), terms: z.array(z.object({ term: z.string(), faces: z.array(z.number()).optional(), value: z.number() })), total: z.number() });
export type RollDone = z.infer<typeof RollDone>;
/** What answering one gives back: what's seen now, and the roll, unless it was dropped or someone was there first. */
export const RollAnswer = z.object({ sight: Sight, done: RollDone.nullable() });
export type RollAnswer = z.infer<typeof RollAnswer>;
