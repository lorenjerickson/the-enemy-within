import { formatGameTime, formatSpan } from "./calendar.ts";
import { foldAll, type RunEvent } from "./run.ts";

/** A session's summary: headed sections of lines (the old app's lib/sessionLog.ts). */
export type SummarySection = { heading: string; lines: string[] };

const list = (names: string[]) => {
  const xs = [...new Set(names)];
  return xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
};

/**
 * F6P3, as the old app summarised a session from the game at its start and at its end: Time, Attendance (Loren,
 * 2026-12-20 (a)), Discoveries, Objectives and Characters, leaving out any with nothing in them. Worked out from the run's
 * events up to now, for the session begun last. `names` gives character names by id (for who a discovery went to).
 */
export function summarize(events: RunEvent[], names: Map<string, string> = new Map()): SummarySection[] {
  let from = -1;
  events.forEach((e, i) => { if (e.type === "SessionBegun") from = i; });
  if (from < 0) return [];
  const before = events.slice(0, from + 1), these = events.slice(from + 1);
  const sections: SummarySection[] = [];
  const add = (heading: string, lines: string[]) => { if (lines.length) sections.push({ heading, lines }); };
  const nameOf = (id: string) => names.get(id) ?? "someone";

  // Time (game time is kept in seconds; the old app's words are in minutes).
  const t0 = foldAll(before).gameTime / 60, t1 = foldAll(events).gameTime / 60;
  add("Time", [t1 > t0 ? `${formatGameTime(t0)} to ${formatGameTime(t1)} (${formatSpan(t1 - t0)} of game time).` : `No game time passed (${formatGameTime(t1)}).`]);

  // Attendance: each player's last word in this session's lobby and during play.
  let opened = from;
  while (opened > 0 && events[opened - 1]!.type !== "SessionEnded") opened--;
  const last = new Map<string, { how: string | null; name: string }>();
  for (const e of events.slice(opened)) if (e.type === "Attended") last.set(e.player, { how: e.how, name: e.name });
  const who = (how: string) => [...last.values()].filter((v) => v.how === how).map((v) => v.name);
  add("Attendance", [
    ...(who("here").length ? [`Checked in: ${list(who("here"))}.`] : []),
    ...(who("played-for").length ? [`Played by the GM: ${list(who("played-for"))}.`] : []),
    ...(who("kept-out").length ? [`Sat out: ${list(who("kept-out"))}.`] : []),
  ]);

  // Discoveries: who learned each this session, not knowing it before.
  const had = new Map<string, Set<string>>();
  for (const e of before) if (e.type === "DiscoveryRevealed") for (const c of e.to) (had.get(e.discovery) ?? had.set(e.discovery, new Set()).get(e.discovery)!).add(c);
  const told = new Map<string, { name: string; to: string[] }>();
  for (const e of these) if (e.type === "DiscoveryRevealed") {
    const d = told.get(e.discovery) ?? { name: e.name, to: [] };
    d.to.push(...e.to.filter((c) => !had.get(e.discovery)?.has(c) && !d.to.includes(c)));
    told.set(e.discovery, d);
  }
  add("Discoveries", [...told.values()].filter((d) => d.to.length).map((d) => `${d.name}: revealed to ${list(d.to.map(nameOf))}.`));

  // Objectives: new ones, revealed (given to the party), settled.
  const objectives = new Map<string, { name: string; made: boolean; revealed: boolean; outcome: string | null }>();
  const objective = (id: string, name: string) => objectives.get(id) ?? objectives.set(id, { name, made: false, revealed: false, outcome: null }).get(id)!;
  for (const e of these) {
    if (e.type === "RunObjectiveWritten" && e.made) objective(e.id, String(e.fields.name ?? "")).made = true;
    if (e.type === "ObjectiveAssigned") objective(e.objective, e.name).revealed = true;
    if (e.type === "ObjectiveSettled") objective(e.objective, e.name).outcome = e.outcome;
  }
  add("Objectives", [...objectives.values()].flatMap((o) => [
    ...(o.made ? [`${o.name}: new${o.revealed ? ", and revealed" : " (not yet revealed)"}.`] : o.revealed ? [`${o.name}: revealed.`] : []),
    ...(o.outcome ? [`${o.name}: ${o.outcome}.`] : []),
  ]));

  // Characters: health from the start of the session to its end.
  const start = new Map<string, number>();
  for (const e of before) {
    if (e.type === "CharacterHealthRolled") start.set(e.id, e.max);
    if (e.type === "CharacterHealthSet") start.set(e.id, e.current);
  }
  const health = new Map<string, { name: string; from: number | null; to: number }>();
  for (const e of these) if (e.type === "CharacterHealthSet") {
    const was = health.get(e.id)?.from ?? start.get(e.id) ?? (e.how === "damage" ? e.current + e.amount : e.how === "heal" ? e.current - e.amount : e.how === "temporary" ? e.current : null);
    health.set(e.id, { name: e.name, from: was, to: e.current });
  }
  add("Characters", [...health.values()].flatMap((c) => c.from === null || c.from === c.to ? []
    : [c.to <= 0 && c.from > 0 ? `${c.name} fell (health ${c.from} to ${c.to}).` : `${c.name}: health ${c.from} to ${c.to}.`]));
  return sections;
}
