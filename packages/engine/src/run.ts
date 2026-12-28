/**
 * A run's rules for G4's slice of play (g4-tasks.md; G0c EV7, EV16, EV19): for each command, `decide` works out the
 * events from the run's current state, drawing any dice from the source it's given; `fold` applies one event to the
 * state. Both are pure: the same fold keeps the projection, rebuilds it and drives playback, so the three agree by
 * construction (decision 3). Tier 2 slices add their commands and events here.
 */

export type Visibility = "open" | "gm";
export type Status = "not-started" | "in-session" | "between-sessions" | "ended";

/** The run's state: what's projected and snapshotted. */
export type RunState = {
  name: string; status: Status; session: number; gameTime: number;
  /**
   * F6a2: the next session's lobby while it's open, then who attended the session being played (cleared when it ends):
   * each player in the party who checked in, is played for by the GM, or is kept out.
   */
  lobby?: Lobby | null;
};
export type Attendance = "here" | "played-for" | "kept-out";
export type Lobby = { session: number; open: boolean; who: Record<string, { name: string; how: Attendance }> };

/** One die in a roll, in the order the expression names them, with its sign. */
export type RolledDie = { sides: number; rolled: number; sign: 1 | -1 };

/** An action as it was planned: everything it starts with, but when. */
export type PlannedAction = { plan: string; kind: string; words: string; from?: string[]; held?: Record<string, unknown>; given: Record<string, unknown>; gave: string[]; seconds: number };
/** G4's events (G0c 13.1, 13.2, 13.6, 13.9 and section 8's corrections), past tense, in the model's terms. */
export type RunEvent =
  | { type: "RunCreated"; name: string; startsAt: number }
  | { type: "SessionBegun"; session: number }
  | { type: "ClockAdvanced"; seconds: number; to: number }
  | { type: "RollMade"; expression: string; dice: RolledDie[]; modifier: number; total: number; visibility: Visibility }
  | { type: "Corrected"; note: string; visibility: Visibility }
  /** F6P3: `summary` is the GM's words; `sections` what the session changed, as the old app summarised it. */
  | { type: "SessionEnded"; session: number; summary: string; sections?: { heading: string; lines: string[] }[] }
  /** F6a2: the GM opened the next session's lobby. */
  | { type: "SessionOpened"; session: number }
  /** F6a2: a player checked in, or the GM played for an absent one or kept them out; null undoes it. */
  | { type: "Attended"; player: string; name: string; how: Attendance | null }
  | { type: "RunEnded" }
  /**
   * F1 (G0c EV37): the run's campaign pin moved, from which version to which, with what conflicted. Each conflict
   * kept the run's own value (choices come with the conflicts view, G0b question 9); `choices` records them then.
   */
  | { type: "RunRebased"; from: number | null; to: number; conflicts: RebasedConflict[]; choices: [] }
  /**
   * F3d (G0d D22): a character written in the run's layer, made there (`made`) or changed there over the campaign's:
   * `fields` are the fields changed (laid over the run layer's previous revision; null gives one back), and `links` the
   * character's whole set of links as the run sees it.
   */
  | { type: "RunCharacterWritten"; id: string; made: boolean; fields: Record<string, unknown>; links: RunLink[] }
  /** F3d: a campaign character's changes in the run are given back: it reads as the campaign's again. */
  | { type: "RunCharacterGivenBack"; id: string }
  /** F3d2 (decision 10): a GM's character's maximum health, rolled once in the run when the GM pressed Roll, each die kept. */
  | { type: "CharacterHealthRolled"; id: string; name: string; dice: string; rolls: number[]; plus: number; max: number }
  /** F3d2 (decision 9): the GM changed a character's health in the run; `current` and `temporary` are what it is now. */
  | { type: "CharacterHealthSet"; id: string; name: string; how: HealthChange; amount: number; current: number; temporary: number }
  /** What one of the system's rules published when something changed for a character, in the system's words ("Ada went down."). */
  | { type: "RuleSaid"; id: string; what: string; words: string }
  /** F4e (D8): the run's tokens, worked out from the placements and the party's start of the version it reads, when it's made or updated. */
  /** placed (F6P9, the old app): the GM placed a party character in the start area; name is theirs. */
  | { type: "TokensPlaced"; why: "made" | "updated" | "joined" | "left" | "placed"; tokens: RunToken[]; name?: string }
  /** F6b2: a token walked a route (its first point where it was, its last where it stopped), at a pace, moved by whom. */
  /** put (F6P8, the old app's drag): the GM put it there at once: no route, no traps, no walk to play. */
  /** short: one of the system's rules asked for this walk, and it ended before the position asked for: as far as the rule let it go ("limit"), or as near as there's a way to ("near"). */
  | { type: "TokenMoved"; token: string; name: string; level: string; path: { x: number; y: number }[]; feetPerSecond: number; by: string; put?: boolean; short?: "limit" | "near"; /** The active action this second of it was walked for. */ action?: string }
  /**
   * An action chosen for a token: active from now, with everything chosen for it (`given`), for `seconds` at most. Each
   * second it's active the system's rules hear of it (ActionSecond), until its time is used up or a rule interrupts it.
   */
  | { type: "ActionStarted"; action: string; token: string; name: string; kind: string; /** The planned one this is, in an encounter. */ plan?: string; words: string; /** Where in whoever does it what granted it is, when it isn't them. */ from?: string[]; given: Record<string, unknown>; /** What was chosen from what they have, as it was. */ held?: Record<string, unknown>; gave: string[]; seconds: number; by: string }
  | { type: "ActionSecond"; action: string; second: number; /** It has had all its seconds, and the rules hear that it completes. */ completes?: true }
  /**
   * The rules' answer to something waits for rolls they requested: none of it has happened. Once they're all in, the rules
   * get the same event again, with everything as it was `behind` positions before this one, and with what else was rolled
   * for it (`thrown`). The same `wait` again: that led to more rolls.
   */
  | { type: "RuleWaits"; wait: string; behind: number; thrown: Record<string, RuleRoll>;
      why: { of: "action" | "completes"; action: string } | { of: "declared"; token: string; event: string; given: Record<string, unknown>; gave: string[] } | { of: "moved"; token: string; from: { x: number; y: number }; to: { x: number; y: number }; nth: number; action?: string }
        | { of: "area"; how: "enters" | "leaves" | "inside"; area: string; token: string; at: { x: number; y: number }; nth: number; action?: string }
        | { of: "use"; how: "used" | "unused"; token: string; thing: unknown; nth: number }
        /** `token`: which of those in it that's for, or nothing when it's for the encounter itself. */
        | { of: "encounter"; token: string; nth: number }
        /** Given by a player (`by`) to the thing `on`; worked out afresh from how things are once the rolls are in. */
        | { of: "command"; command: string; on: string; by: string; given: Record<string, unknown> } }
  /** One of those rolls: whoever has the token makes it, or the GM. `key`: where it is in what the event led to. */
  | { type: "RuleRollAsked"; request: string; wait: string; key: string; token: string | null; /** Whose it is, when they have no token for it. */ player?: string; name: string; label: string; formula: string }
  /** It was made: every die and term, and what they come to. What that means is up to the rules. */
  | { type: "RuleRollAnswered"; request: string; name: string; label: string; came: RuleRoll; by: string; gm: boolean }
  /** All of it is in and what follows from it happened, or the GM dropped it and none of it does. */
  | { type: "RuleWaitOver"; wait: string; dropped?: { name: string; label: string; by: string } }
  /**
   * One of the system's rules changed a value: of the token's thing, or of something it has (`path`: the fields, and a
   * map's keys, that lead there). What a thing's values are is what its entity starts with, and then each of these.
   */
  | { type: "ValueSet"; token: string; name: string; path: string[]; value: string; words: string; from: number | boolean | null; to: number | boolean; by: string }
  /**
   * The same for a field that holds something else: `to` is all it holds now, each thing in it with its own values, and
   * someone on the map as `{ $ref }`. `was` and `now`: what that is in words.
   */
  | { type: "ThingSet"; token: string; name: string; path: string[]; value: string; words: string; was: string; now: string; to: unknown; by: string }
  /** What a command led to being so, for what the campaign instance holds and for the tokens: only what changed. */
  | { type: "StateSet"; by: string; things: Record<string, Record<string, unknown>>; tokens: Record<string, Record<string, unknown>> }
  /** seconds and feet: how long it was active, and how far its token went in that time. */
  | { type: "ActionEnded"; action: string; token: string; name: string; words: string; how: "completed" | "interrupted" | "abandoned"; seconds: number; feet: number }
  /**
   * An encounter: everyone in it plans at once, then a round's seconds pass and everything planned happens in them. What
   * isn't finished when they're over is abandoned, and the next round is planned afresh. `order`: whose comes first when
   * two want the same thing in the same second, the highest; what it's made of is the system's.
   */
  | { type: "EncounterStarted"; encounter: string; by: string }
  | { type: "OrderSet"; token: string; name: string; order: number; by: string }
  | { type: "PlanSet"; token: string; name: string; plan: PlannedAction[]; by: string }
  | { type: "PlanReady"; token: string; name: string; ready: boolean; by: string }
  | { type: "RoundStarted"; round: number; seconds: number; /** Who hadn't said they were ready. */ without: string[]; by: string }
  | { type: "RoundSecond"; second: number }
  /**
   * Some of them want the same thing in the same second, and none comes before the others: the second hasn't happened, and
   * waits for the GM to say who goes first. `dice`: what the rules threw in it, to come back the same when it does.
   */
  | { type: "TieAsked"; tie: string; second: number; over: string; who: { token: string; name: string; words: string }[]; dice: Record<string, Record<string, RuleRoll>> }
  /** Who the GM said goes first, for the rest of the round, and before whom. */
  | { type: "TieSettled"; tie: string; first: string; name: string; before: { token: string; name: string }[]; over: string; by: string }
  | { type: "RoundEnded"; round: number; /** What was planned and never began. */ dropped: { name: string; words: string }[] }
  | { type: "EncounterEnded"; by: string }
  /**
   * F6b3: a walk cut short (by a trigger or hazard it entered, a level link it reached, or someone coming into view) is
   * held for the GM where it stopped; `to` is where it was going. The GM's only (a hidden trap's name is in it).
   */
  /** F6P6 (the old play/walk.ts): a trigger or hazard went off as a token walked through it (or where its walk ended) without stopping it. */
  | { type: "WentOff"; token: string; name: string; level: string; zone: { kind: "trigger" | "hazard"; id: string; name: string }; when: "enter" | "end-move"; by: string }
  | { type: "WalkHeld"; hold: string; token: string; name: string; level: string; at: { x: number; y: number }; to: { x: number; y: number };
      cause: { kind: "trigger" | "hazard" | "link" | "seen"; id: string | null; name: string }; by: string }
  /** F6b3: the GM settled a hold: carry on (the rest is walked), stop there, or step in (with the GM's note). */
  | { type: "HoldSettled"; hold: string; token: string; name: string; how: "carry-on" | "stop" | "step-in"; note: string }
  /**
   * F6b4a (E5): a walk reached a level link and stopped on it; whoever moves the token is asked "Go to …?". `link` is
   * the link's structure, `to` the level it leads to. Open until answered, or until the token walks on (that's staying).
   */
  /** back (F6P7): where the walker was just before coming onto the link; Stay steps them back there (the old app). */
  | { type: "LevelLinkOffered"; offer: string; token: string; name: string; level: string; link: string; to: string; toName: string; by: string; back?: { x: number; y: number } }
  /** F6b4a: the offer taken: the token is on level `to`, at `at` (the link there that leads back, else the same spot). */
  | { type: "LevelLinkTaken"; offer: string; token: string; name: string; from: string; to: string; toName: string; at: { x: number; y: number }; by: string }
  /** F6b4a: the offer turned down: the token stays on the link. */
  | { type: "LevelLinkDeclined"; offer: string; token: string; name: string; toName: string; by: string }
  /**
   * F6b4b (E11): a spot pinged on a level, shown to everyone looking at it for a few seconds; `name` the pinger's
   * name (as the old app had it), `gm` whether the GM pinged.
   */
  | { type: "Pinged"; ping: string; level: string; at: { x: number; y: number }; name: string; gm: boolean; by: string }
  /**
   * F5a: a discovery the GM made (`made`) or changed in the run, written in the run's layer: `fields` laid over its
   * previous revision there, `gmFields` its GM-only facet (the GM's text), `links` its whole set (what it's on).
   */
  | { type: "RunDiscoveryWritten"; id: string; made: boolean; fields: Record<string, unknown>; gmFields: Record<string, unknown>; links: RunLink[] }
  /** F5a: a discovery made in the run, removed (a tombstone). */
  | { type: "RunDiscoveryRemoved"; id: string; name: string }
  /** F5b: an objective the GM made or changed in the run, written like a discovery (its GM notes are `gmFields`). */
  | { type: "RunObjectiveWritten"; id: string; made: boolean; fields: Record<string, unknown>; gmFields: Record<string, unknown>; links: RunLink[] }
  /** F5b: an objective made in the run, removed (a tombstone). */
  | { type: "RunObjectiveRemoved"; id: string; name: string }
  /**
   * F5e (decision 1): a discovery revealed to characters (`to`), by one of them or none (`revealer`), by hand ("table")
   * or a path's kind; `given` is what each grant gave, and to whom, worked out when revealed (decision 2).
   */
  | { type: "DiscoveryRevealed"; reveal: string; discovery: string; name: string; to: string[]; revealer: string | null; how: string; given: RevealGiven[] }
  /** F5e: a reveal taken back from characters, and what it gave them with it. */
  | { type: "RevealRetracted"; reveal: string; name: string; from: string[] }
  /** F5e: an objective assigned in the run, to characters, or to the whole party (`to` null); `by` the reveal that assigned it, if one did. */
  | { type: "ObjectiveAssigned"; objective: string; name: string; to: string[] | null; by: string | null }
  /** F5e: an objective settled; `by` the reveal that completed it, if one did. */
  | { type: "ObjectiveSettled"; objective: string; name: string; outcome: "succeeded" | "failed"; by: string | null }
  | CheckRolledEvent
  | RollAskedEvent
  | RollAnsweredEvent
  | RollClosedEvent
  | HazardLandedEvent
  /** F6a1: a player's character joined the run, or left it (`by`: the GM took it out; null: the player left). */
  | { type: "RunJoined"; character: string; name: string; player: string }
  | { type: "RunLeft"; character: string; name: string; player: string; by: string | null };

/** F5e2: a check rolled for a character at a thing (the GM's, for the GM's characters): the d20, the modifier, the total, and the reveal it made (none: its total fell in no band). */
/**
 * F6c1 (the old app's roll requests): a roll asked of a player's character, which waits for its player (or of the GM's
 * own, rolled at once). `source` names what asked (a check at a thing, an ad hoc ask): two sources are two rolls, and
 * a repeat ask from the same source before it's rolled keeps the one asked. `roll`: skill:x, attribute:x or save:x.
 */
/** What a formula came to, each term with its dice. */
export type RuleRoll = { formula: string; terms: { term: string; faces?: number[]; value: number }[]; total: number };
export type RollAskedEvent = { type: "RollAsked"; request: string; source: string; character: string; name: string; player: string | null; roll: string; purpose: string; dc: number | null; blind: boolean; by: string;
  /** F6c2: advantage or disadvantage (the GM's, else the system's); older requests have none: normal. */
  mode?: "normal" | "advantage" | "disadvantage" };
/** F6c1: the server rolled it (two d20s for the d20 test; the first kept unless advantage or disadvantage). */
/** F6c3: a hazard a walk set off landed on the walker: its save (if any), the damage it did, and whether they went down. */
export type HazardLandedEvent = { type: "HazardLanded"; token: string; name: string; hazard: string; what: string; dormant: boolean; save: { attribute: string; total: number; dc: number; saved: boolean } | null; amount: number; down: boolean; by: string };
export type RollAnsweredEvent = { type: "RollAnswered"; request: string; outcome?: string; name: string; roll: string; source: string; blind: boolean; faces: number[]; modifier: number; total: number; by: string };
export type RollClosedEvent = { type: "RollClosed"; request: string; by: string };
export type CheckRolledEvent = { type: "CheckRolled"; at: string; roll: string; character: string; name: string; d20: number; modifier: number; total: number; reveal: string | null; discovery: string | null };

/** F5e: one grant of a reveal (its own fields, as the discovery had them) and the characters it went to. */
export type RevealGiven = { grant: Record<string, unknown>; to: string[] };

/** F4e: a token where it starts: on a level, at a spot in feet; a creature or a character, from a placement or set out in the party's start. */
export type RunToken = { id: string; level: string; at: { x: number; y: number }; name: string; of: { kind: "creature" | "character"; id: string }; from: "placement" | "party" };

/** How the GM changes health: damage (temporary health first, never below 0), heal (up to the maximum), temporary health (set), restore (to the maximum). */
export type HealthChange = "damage" | "heal" | "temporary" | "restore";

/** A link as a run's character event carries it. */
export type RunLink = { kind: string; to: string; gmOnly?: boolean };

/** A conflict as a rebase records it (the API's RebaseConflict). */
export type RebasedConflict = { kind: string; id: string; name: string; reason: "changed-both" | "removed-upstream"; fields: string[] };

export type RunCommand =
  /**
   * F6P1: `present`, filled in by the API (never the GM's screen), is who had the lobby or play page open as play
   * began: each is recorded once as attending ("here"), unless the GM already played for them or kept them out.
   */
  | { type: "begin-session"; present?: { player: string; name: string }[] }
  /** F6a2: opens the next session's lobby. */
  | { type: "open-session"; summary?: string; sections?: { heading: string; lines: string[] }[] }
  /** F6a2: given by the API (who and their character's name), never as a client sends it. */
  | { type: "attend"; player: string; name: string; how: Attendance | null }
  | { type: "advance-clock"; minutes: number }
  | { type: "roll"; expression: string; visibility: Visibility }
  | { type: "correct"; note: string; visibility: Visibility }
  | { type: "end-session"; summary: string; sections?: { heading: string; lines: string[] }[] }
  | { type: "end-run" }
  /** Given by the API's update route, never by a client: it works out the conflicts from the versions first. */
  | { type: "rebase"; from: number | null; to: number; conflicts: RebasedConflict[] }
  /** Given by the API when a run is made or updated, never by a client. */
  | { type: "place-tokens"; why: "made" | "updated"; tokens: RunToken[] };

export type Refusal = "not-dice" | "session-in-progress" | "no-session" | "run-ended" | "lobby-open" | "no-lobby";
export type Decision = { ok: true; events: RunEvent[] } | { ok: false; reason: Refusal; message: string };

/** The version of these rules: a projection or snapshot built by another is rebuilt, not trusted (EV22). */
export const RULES_VERSION = 1;

/** Game time is in seconds from the start of day 1 (G0d D3). Day 1, 08:00 is when a run's clock starts unless the GM
 * says otherwise. */
export const DEFAULT_START = 8 * 3600;

export const EMPTY: RunState = { name: "", status: "not-started", session: 0, gameTime: 0 };

export function fold(s: RunState, e: RunEvent): RunState {
  switch (e.type) {
    case "RunCreated": return { name: e.name, status: "not-started", session: 0, gameTime: e.startsAt };
    case "SessionBegun": return { ...s, status: "in-session", session: e.session, ...(s.lobby?.open ? { lobby: { ...s.lobby, open: false } } : {}) };
    case "SessionOpened": return { ...s, lobby: { session: e.session, open: true, who: {} } };
    case "Attended": {
      if (!s.lobby) return s;
      const who = { ...s.lobby.who };
      if (e.how) who[e.player] = { name: e.name, how: e.how }; else delete who[e.player];
      return { ...s, lobby: { ...s.lobby, who } };
    }
    case "ClockAdvanced": return { ...s, gameTime: e.to };
    case "SessionEnded": { const { lobby: _, ...rest } = s; return { ...rest, status: "between-sessions" }; }
    case "RunEnded": return { ...s, status: "ended" };
    case "RollMade":
    case "Corrected":
    case "RunRebased":
    case "RunCharacterWritten":
    case "RunCharacterGivenBack":
    case "CharacterHealthRolled":
    case "CharacterHealthSet":
    case "RuleSaid":
    case "TokensPlaced":
    case "TokenMoved":
    case "ActionStarted":
    case "ActionSecond":
    case "ValueSet":
    case "ThingSet":
    case "StateSet":
    case "RuleWaits":
    case "RuleRollAsked":
    case "RuleRollAnswered":
    case "RuleWaitOver":
    case "ActionEnded":
    case "EncounterStarted":
    case "OrderSet":
    case "PlanSet":
    case "PlanReady":
    case "RoundStarted":
    case "RoundSecond":
    case "TieAsked":
    case "TieSettled":
    case "RoundEnded":
    case "EncounterEnded":
    case "WalkHeld":
    case "WentOff":
    case "HoldSettled":
    case "LevelLinkOffered":
    case "LevelLinkTaken":
    case "LevelLinkDeclined":
    case "Pinged":
    case "RunDiscoveryWritten":
    case "RunDiscoveryRemoved":
    case "RunObjectiveWritten":
    case "RunObjectiveRemoved":
    case "DiscoveryRevealed":
    case "RevealRetracted":
    case "ObjectiveAssigned":
    case "ObjectiveSettled":
    case "CheckRolled": return s;
    case "RollAsked":
    case "RollAnswered":
    case "RollClosed":
    case "HazardLanded": return s;
    case "RunJoined":
    case "RunLeft": return s;
  }
}

export const foldAll = (events: Iterable<RunEvent>, from: RunState = EMPTY) => {
  let s = from;
  for (const e of events) s = fold(s, e);
  return s;
};

/** Whether an event can be seen by everyone in the run, or by the GM only (EV12). */
const OF_ENCOUNTERS = new Set(["EncounterStarted", "OrderSet", "PlanSet", "PlanReady", "RoundStarted", "RoundSecond", "TieAsked", "TieSettled", "RoundEnded", "EncounterEnded"]);
export const gmOnly = (e: RunEvent) => OF_ENCOUNTERS.has(e.type) || e.type === "RunRebased" || e.type === "TokensPlaced" || e.type === "TokenMoved" || e.type === "ActionStarted" || e.type === "ActionSecond" || e.type === "ValueSet" || e.type === "ThingSet" || e.type === "StateSet" || e.type === "RuleWaits" || e.type === "RuleRollAsked" || e.type === "RuleRollAnswered" || e.type === "RuleWaitOver" || e.type === "ActionEnded" || e.type === "WalkHeld" || e.type === "WentOff" || e.type === "HoldSettled" ||
  e.type === "LevelLinkOffered" || e.type === "LevelLinkTaken" || e.type === "LevelLinkDeclined" || e.type === "Pinged" || e.type === "RunCharacterWritten" || e.type === "RunCharacterGivenBack" ||
  e.type === "RunDiscoveryWritten" || e.type === "RunDiscoveryRemoved" || e.type === "RunObjectiveWritten" || e.type === "RunObjectiveRemoved" ||
  e.type === "DiscoveryRevealed" || e.type === "RevealRetracted" || e.type === "ObjectiveAssigned" || e.type === "ObjectiveSettled" || e.type === "CheckRolled" || e.type === "RollAsked" || e.type === "RollAnswered" || e.type === "RollClosed" || e.type === "HazardLanded" ||
  e.type === "CharacterHealthRolled" || e.type === "CharacterHealthSet" || e.type === "RuleSaid" || ((e.type === "RollMade" || e.type === "Corrected") && e.visibility === "gm");

/** A snapshot is written after these (EV24: at least at every session's end). */
export const snapshotAfter = (e: RunEvent) => e.type === "SessionEnded" || e.type === "RunEnded";

/** The run's stream accepts nothing after this (EV1). */
export const closes = (e: RunEvent) => e.type === "RunEnded";

type Term = { count: number; sides: number; sign: 1 | -1 } | { flat: number };

/** Parses `2d6+1`, `d20 - 1 + 1d4`: dice and whole numbers added or taken away. Null if it isn't one. */
export function parseDice(expression: string): Term[] | null {
  const s = expression.replace(/\s+/g, "").toLowerCase();
  if (!s || !/^[+-]?(\d*d\d+|\d+)([+-](\d*d\d+|\d+))*$/.test(s)) return null;
  const terms: Term[] = [];
  for (const [, sign, body] of s.matchAll(/([+-]?)(\d*d\d+|\d+)/g)) {
    const sg = sign === "-" ? -1 : 1;
    const d = body!.match(/^(\d*)d(\d+)$/);
    if (d) {
      const count = d[1] ? Number(d[1]) : 1;
      const sides = Number(d[2]);
      if (count < 1 || count > 100 || sides < 2 || sides > 1000) return null;
      terms.push({ count, sides, sign: sg });
    } else terms.push({ flat: sg * Number(body) });
  }
  return terms.some((t) => "sides" in t) ? terms : null;
}

/** Decides a command against the state (EV7 step 3). `die(sides)` is the run's random source, called once per die. */
export function decide(s: RunState, c: RunCommand, die: (sides: number) => number): Decision {
  const no = (reason: Refusal, message: string): Decision => ({ ok: false, reason, message });
  if (s.status === "ended") return no("run-ended", "This run has ended.");
  switch (c.type) {
    case "begin-session":
      if (s.status === "in-session") return no("session-in-progress", "A session is already in progress.");
      // F6P2 (the old app): play begins from a session's lobby, which "Start new session" opens.
      if (!s.lobby?.open) return no("no-lobby", "Start a new session first: the players gather in its lobby.");
      return { ok: true, events: [
        ...(s.lobby?.open ? (c.present ?? []).filter((p) => !s.lobby!.who[p.player]).map((p): RunEvent => ({ type: "Attended", player: p.player, name: p.name, how: "here" })) : []),
        { type: "SessionBegun", session: s.session + 1 },
      ] };
    case "open-session":
      // F6P2 (the old app's "Start new session"): a running session ends first, with its summary.
      if (s.lobby?.open) return no("lobby-open", `Session ${s.lobby.session} is open already.`);
      return { ok: true, events: [
        ...(s.status === "in-session" ? [{ type: "SessionEnded", session: s.session, summary: (c.summary ?? "").trim(), ...(c.sections ? { sections: c.sections } : {}) } as RunEvent] : []),
        { type: "SessionOpened", session: s.session + 1 },
      ] };
    case "attend":
      // F6P2 (the old app): attendance is set in the lobby or during play.
      if (!s.lobby?.open && !(s.status === "in-session" && s.lobby?.session === s.session)) return no("no-lobby", "There's no session open to check in to.");
      if ((s.lobby.who[c.player]?.how ?? null) === c.how) return { ok: true, events: [] };
      return { ok: true, events: [{ type: "Attended", player: c.player, name: c.name, how: c.how }] };
    case "end-session":
      if (s.status !== "in-session") return no("no-session", "There's no session in progress.");
      return { ok: true, events: [{ type: "SessionEnded", session: s.session, summary: c.summary.trim(), ...(c.sections ? { sections: c.sections } : {}) }] };
    case "advance-clock":
      return { ok: true, events: [{ type: "ClockAdvanced", seconds: c.minutes * 60, to: s.gameTime + c.minutes * 60 }] };
    case "roll": {
      const terms = parseDice(c.expression);
      if (!terms) return no("not-dice", "That's not a dice expression (try 2d6+1).");
      const dice: RolledDie[] = [];
      let modifier = 0;
      for (const t of terms) {
        if ("flat" in t) modifier += t.flat;
        else for (let i = 0; i < t.count; i++) dice.push({ sides: t.sides, rolled: die(t.sides), sign: t.sign });
      }
      const total = dice.reduce((n, d) => n + d.sign * d.rolled, modifier);
      return { ok: true, events: [{ type: "RollMade", expression: c.expression.replace(/\s+/g, ""), dice, modifier, total, visibility: c.visibility }] };
    }
    case "correct":
      return { ok: true, events: [{ type: "Corrected", note: c.note.trim(), visibility: c.visibility }] };
    case "rebase":
      return { ok: true, events: [{ type: "RunRebased", from: c.from, to: c.to, conflicts: c.conflicts, choices: [] }] };
    case "place-tokens":
      return { ok: true, events: [{ type: "TokensPlaced", why: c.why, tokens: c.tokens }] };
    case "end-run":
      return { ok: true, events: [...(s.status === "in-session" ? [{ type: "SessionEnded", session: s.session, summary: "" } as const] : []), { type: "RunEnded" }] };
  }
}
