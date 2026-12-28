/** The run's views in the UI's terms (G0e API-15, API-16; EV23): never events, filtered for their viewer. */
import type { LogEntry, RunCard, RunState, RunUpdate, RunView } from "@wanderlust/contracts";
import type { RunEvent, RunState as Folded } from "@wanderlust/engine/run";
import type { UserId } from "@wanderlust/domain";
import type { Appended, Recorded, RunListing, RunScope } from "@wanderlust/services";
import type { Repos } from "./deps.ts";

export const stateView = (s: Folded): RunState => ({
  status: s.status, session: s.session, gameTime: s.gameTime,
  ...(s.lobby ? { lobby: { session: s.lobby.session, open: s.lobby.open, who: Object.entries(s.lobby.who).map(([userId, w]) => ({ userId, name: w.name, how: w.how })) } } : {}),
});
export const cardView = (r: RunListing): RunCard => ({ id: r.id, name: r.name, state: stateView(r.state), image: null });

const what = (e: RunEvent): LogEntry["what"] => {
  switch (e.type) {
    case "RunCreated": return { type: "run-created", name: e.name };
    case "SessionBegun": return { type: "session-begun", session: e.session };
    case "ClockAdvanced": return { type: "clock-advanced", seconds: e.seconds, to: e.to };
    case "RollMade": return { type: "rolled", expression: e.expression, dice: e.dice, modifier: e.modifier, total: e.total };
    case "Corrected": return { type: "corrected", note: e.note };
    case "SessionEnded": return { type: "session-ended", session: e.session, summary: e.summary };
    case "RunEnded": return { type: "run-ended" };
    case "RunRebased": return { type: "rebased", from: e.from, to: e.to, conflicts: e.conflicts.length };
    case "RunCharacterWritten": return { type: "character", how: e.made ? "made" : "changed", name: typeof e.fields.name === "string" ? e.fields.name : null };
    case "RunCharacterGivenBack": return { type: "character", how: "given-back", name: null };
    case "CharacterHealthRolled": return { type: "health", name: e.name, how: "rolled", amount: e.max, current: e.max, temporary: 0, rolls: e.rolls };
    case "TokensPlaced": return { type: "tokens", why: e.why, count: e.tokens.length, name: e.name ?? "" };
    case "WalkHeld": return { type: "held", name: e.name, cause: { kind: e.cause.kind, name: e.cause.name } };
    case "WentOff": return { type: "went-off", name: e.name, kind: e.zone.kind, what: e.zone.name };
    case "HoldSettled": return { type: "settled", name: e.name, how: e.how, note: e.note };
    case "Pinged": return { type: "pinged", name: e.name };
    case "LevelLinkOffered": return { type: "level-link", name: e.name, how: "reached", to: e.toName };
    case "LevelLinkTaken": return { type: "level-link", name: e.name, how: "went", to: e.toName };
    case "LevelLinkDeclined": return { type: "level-link", name: e.name, how: "stayed", to: e.toName };
    case "ThingSet": return { type: "thing", name: e.name, what: e.words, from: e.was, to: e.now };
    case "ValueSet": return { type: "value", name: e.name, what: e.words, from: e.from, to: e.to };
    case "RuleRollAsked": return { type: "rule-roll", how: "asked", name: e.name, label: e.label, formula: e.formula, total: null };
    case "RuleRollAnswered": return { type: "rule-roll", how: "rolled", name: e.name, label: e.label, formula: e.came.formula, total: e.came.total };
    case "StateSet":
    case "RuleWaits":
    case "RuleWaitOver": return { type: "rule-roll", how: "dropped", name: ("dropped" in e && e.dropped?.name) || "", label: ("dropped" in e && e.dropped?.label) || "", formula: "", total: null };
    case "ActionStarted": return { type: "action", name: e.name, what: e.words, how: "started", gave: e.gave, seconds: e.seconds, feet: 0 };
    case "ActionEnded": return { type: "action", name: e.name, what: e.words, how: e.how, gave: [], seconds: e.seconds, feet: Math.round(e.feet) };
    case "EncounterStarted": return { type: "encounter", how: "started", round: 1, name: "", words: [], order: null };
    case "EncounterEnded": return { type: "encounter", how: "ended", round: 0, name: "", words: [], order: null };
    case "OrderSet": return { type: "encounter", how: "order", round: 0, name: e.name, words: [], order: e.order };
    case "PlanSet": return { type: "encounter", how: "planned", round: 0, name: e.name, words: e.plan.map((p) => p.words), order: null };
    case "PlanReady": return { type: "encounter", how: e.ready ? "ready" : "unready", round: 0, name: e.name, words: [], order: null };
    case "RoundStarted": return { type: "encounter", how: "round", round: e.round, name: "", words: e.without, order: null };
    case "RoundSecond": return { type: "encounter", how: "second", round: e.second, name: "", words: [], order: null };
    case "TieAsked": return { type: "encounter", how: "tied", round: e.second, name: "", words: e.who.map((w) => w.name), order: null, over: e.over };
    case "TieSettled": return { type: "encounter", how: "decided", round: 0, name: e.name, words: e.before.map((b) => b.name), order: null, over: e.over };
    case "RoundEnded": return { type: "encounter", how: "over", round: e.round, name: "", words: e.dropped.map((d) => `${d.name}'s ${d.words}`), order: null };
    case "ActionSecond": return { type: "action", name: "", what: "", how: "second", gave: [], seconds: e.second, feet: 0 };
    case "TokenMoved": return { type: "moved", name: e.name, put: !!e.put, ...(e.short ? { short: e.short } : {}), feet: Math.round(e.path.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - e.path[i]!.x, p.y - e.path[i]!.y), 0)) };
    case "RunDiscoveryWritten": return { type: "discovery", how: e.made ? "made" : "changed", name: String(e.fields.name ?? "") };
    case "RunDiscoveryRemoved": return { type: "discovery", how: "removed", name: e.name };
    case "RunObjectiveWritten": return { type: "objective", how: e.made ? "made" : "changed", name: String(e.fields.name ?? "") };
    case "RunObjectiveRemoved": return { type: "objective", how: "removed", name: e.name };
    case "DiscoveryRevealed": return { type: "reveal", how: "revealed", name: e.name, count: e.to.length };
    case "RevealRetracted": return { type: "reveal", how: "retracted", name: e.name, count: e.from.length };
    case "RunJoined": return { type: "party", how: "joined", name: e.name, taken: false };
    case "RunLeft": return { type: "party", how: "left", name: e.name, taken: e.by !== null };
    case "SessionOpened": return { type: "session-opened", session: e.session };
    case "Attended": return { type: "attended", name: e.name, how: e.how };
    case "HazardLanded": return { type: "hazard", name: e.name, what: e.what, dormant: e.dormant, save: e.save, amount: e.amount, down: e.down };
    case "RollAsked": return { type: "roll", how: "asked", name: e.name, roll: e.roll, blind: e.blind, total: null };
    case "RollAnswered": return { type: "roll", how: "rolled", name: e.name, roll: e.roll, blind: e.blind, total: e.total };
    case "RollClosed": return { type: "roll", how: "closed", name: "", roll: "", blind: false, total: null };
    case "CheckRolled": return { type: "check", name: e.name, roll: e.roll, total: e.total, revealed: !!e.reveal };
    case "ObjectiveAssigned": return { type: "objective-state", how: "assigned", name: e.name };
    case "ObjectiveSettled": return { type: "objective-state", how: e.outcome, name: e.name };
    case "RuleSaid": return { type: "rule", words: e.words };
    case "CharacterHealthSet": return { type: "health", name: e.name, how: e.how, amount: e.amount, current: e.current, temporary: e.temporary, rolls: [] };
  }
};

/** Names for who gave the commands, as the GM sees them; a spectator is never told (EV11). */
export async function namesFor(repos: Repos, scope: RunScope, events: Recorded[]) {
  const names = new Map<string, string>();
  if (scope.as !== "gm") return names;
  for (const id of new Set(events.map((e) => e.givenBy).filter((x): x is UserId => !!x))) {
    const a = await repos.accounts.byId(id);
    if (a) names.set(id, a.name ?? a.email.split("@")[0]!);
  }
  return names;
}

export const entry = (r: Recorded, names: Map<string, string>): LogEntry => ({
  position: r.position,
  at: r.recordedAt.toISOString(),
  gameTime: r.gameTime,
  by: (r.givenBy && names.get(r.givenBy)) ?? null,
  visibility: r.gmOnly ? "gm" : "open",
  what: what(r.event),
});

/** Who may see a recorded event: the GM everything, anyone else what's open (EV12; per character from F3/F6). */
export const visibleTo = (scope: RunScope, r: Recorded) => scope.as === "gm" || !r.gmOnly;
/** What an active action does each second isn't a line of the log: that it began and how it ended are. */
const logged = (r: Recorded) => !(["ActionSecond", "RoundSecond", "TieAsked", "PlanSet", "PlanReady", "RuleWaits", "StateSet"].includes(r.event.type) || (r.event.type === "RuleWaitOver" && !r.event.dropped) || (r.event.type === "TokenMoved" && r.event.action));

export async function runView(repos: Repos, scope: RunScope): Promise<RunView> {
  const [{ state, position }, events] = await Promise.all([repos.runs.current(scope), repos.runs.read(scope)]);
  const upTo = events.filter((e) => e.position <= position);
  const names = await namesFor(repos, scope, upTo);
  return {
    id: scope.runId,
    scope: { worldId: scope.worldId, campaignId: scope.campaignId },
    name: state.name,
    viewer: scope.as === "gm" ? "gm" : scope.as === "player" ? "player" : "spectator",
    position,
    state: stateView(state),
    log: upTo.filter(logged).map((e) => entry(e, names)).reverse(),
  };
}

/** The update an append makes for one viewer (EV23). */
export const updateFor = (scope: RunScope, appended: Appended, names: Map<string, string>): RunUpdate => ({
  kind: "changes",
  runId: scope.runId,
  position: appended.position,
  state: stateView(appended.state),
  added: appended.events.filter((e) => visibleTo(scope, e) && logged(e)).map((e) => entry(e, names)).reverse(),
});
