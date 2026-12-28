import { gameClock, type LogEntry, type RunState } from "@wanderlust/contracts";

/** The run screens' wording (G4 list, reviewed by Loren 2026-12-11). */
export const STATUS: Record<RunState["status"], string> = {
  "not-started": "Not started",
  "in-session": "Session in progress",
  "between-sessions": "Between sessions",
  ended: "Ended",
};

/** "Session 2 in progress · Day 1, 14:30" */
export function statusLine(s: RunState) {
  const what = s.status === "in-session" ? `Session ${s.session} in progress` : STATUS[s.status];
  return `${what} · ${gameClock(s.gameTime)}`;
}

/** "30 minutes", "2 hours", "1 hour 30 minutes" */
export function duration(seconds: number) {
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60);
  const part = (n: number, one: string) => (n ? `${n} ${one}${n === 1 ? "" : "s"}` : "");
  return [part(h, "hour"), part(m, "minute")].filter(Boolean).join(" ") || "a moment";
}

/** One log line, as the viewer sees it. */
/** F6P7: whether an entry is shown in the log: the old app's had no line for reaching a level link or staying. */
export const inLog = (e: LogEntry) => !(e.what.type === "level-link" && (e.what.how === "reached" || e.what.how === "stayed")) && !(e.what.type === "roll" && e.what.how === "closed");

/** F6c1: a roll's name: "a Perception check", "an Agility save". */
export const rollName = (roll: string) => {
  const [kind, name] = roll.split(":") as [string, string];
  const word = name.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  return `${/^[aeiou]/i.test(word) ? "an" : "a"} ${word} ${kind === "save" ? "save" : "check"}`;
};
/** F6c1: the old roll prompt's words. */
export const RULE_ROLL = { waiting: "Waiting for rolls", forThem: "Roll for them", drop: "Drop", dropNote: "What asked for it goes on as if it hadn’t happened" } as const;
/** A roll's terms, each with its dice: "2d6 [3, 4] + 1". */
export const termsWords = (terms: { term: string; faces?: number[] }[]) => terms.map((t, i) => (i ? (t.term.startsWith("-") ? " - " : " + ") + t.term.replace(/^-/, "") : t.term) + (t.faces ? ` [${t.faces.join(", ")}]` : "")).join("");
export const ROLL_WORDS = { roll: "Roll", rolling: "Rolling…", close: "Close", blind: "This is a blind roll for GM's eyes only", rolledForGm: "Rolled for the GM." } as const;
/** F6c1: what the prompt asks for: what it's for, else "Roll a Perception check for Wren". */
export const rollPrompt = (r: { name: string; roll: string; purpose: string }) => r.purpose || `Roll ${rollName(r.roll)} for ${r.name}`;
export const moreRolls = (n: number) => (n > 0 ? `${n} more ${n === 1 ? "roll" : "rolls"} after this one` : "");
/** F6c2: the old breakdown's line under an advantage or disadvantage roll. */
export const modeNote = (m: "normal" | "advantage" | "disadvantage") => (m === "normal" ? "" : `${modeLabel(m)}: roll the d20 twice and keep the ${m === "advantage" ? "higher" : "lower"}.`);
/** F6c2: a breakdown row's formula, as the old one: the die, then "+ 2" or "− 1". */
export const partFormula = (f: string, first: boolean) => (first ? f : /^-/.test(f) ? f.replace("-", "− ") : `+ ${f}`);
export const modeLabel = (m: "normal" | "advantage" | "disadvantage") => ({ normal: "No advantage", advantage: "Advantage", disadvantage: "Disadvantage" })[m];

/** F6P9: the old "Place the party" prompt's words. */
export const placeLine = (c: { name: string; player: string }) => `Click inside the green start area to place ${c.name} (${c.player}).`;

/** F6P8: the old acting-as bar's words. */
export const actingLine = (a: { name: string; how: "playing" | "watching" }) =>
  a.how === "watching" ? `Watching ${a.name} (they're playing: look, don't touch)` : `Playing as ${a.name}`;

/** F6P7: the old "Go to …?" dialog's words. */
export const linkWords = (to: string) => ({ title: `Go to ${to}?`, stay: "Stay here", go: `Go to ${to}` });

export function logLine(e: LogEntry): string {
  const who = e.by ?? "The GM";
  const w = e.what;
  switch (w.type) {
    case "run-created": return "Run created";
    case "session-begun": return `Session ${w.session} began`;
    case "session-opened": return `Session ${w.session} opened: players check in`;
    case "attended": return w.how === "here" ? `${w.name} checked in` : w.how === "played-for" ? `${w.name} is played by the GM this session` : w.how === "kept-out" ? `${w.name} sits this session out` : `${w.name}'s check-in was undone`;
    case "clock-advanced": return `The clock advanced ${duration(w.seconds)} to ${gameClock(w.to)}`;
    case "rolled": {
      const parts = w.dice.map((d, i) => `${i === 0 ? (d.sign < 0 ? "-" : "") : d.sign < 0 ? "- " : "+ "}${d.rolled}`);
      if (w.modifier) parts.push(`${w.modifier < 0 ? "-" : "+"} ${Math.abs(w.modifier)}`);
      return `${who} rolled ${w.expression}: ${parts.join(" ")} = ${w.total}`;
    }
    case "corrected": return `Correction: ${w.note}`;
    case "session-ended": return `Session ${w.session} ended${w.summary ? `: ${w.summary}` : ""}`;
    case "run-ended": return "The run ended";
    case "tokens": return w.why === "placed" ? `${w.name} was placed` : w.why === "joined" ? "A token set out at the party's start for a joining character" : w.why === "left" ? "A leaving character's token taken off the map"
      : `${w.count} token${w.count === 1 ? "" : "s"} set out on the map${w.why === "updated" ? " again, from the new version" : ""}`;
    case "rebased": return `Updated to version ${w.to}${w.conflicts ? `. Conflicts: your own version is kept (${w.conflicts})` : ""}`;
    case "rule": return w.words.replace(/\.$/, "");
    case "health": {
      const left = `${w.current} health${w.temporary ? ` and ${w.temporary} temporary` : ""}`;
      switch (w.how) {
        case "rolled": return `Rolled ${w.name}'s health: ${w.rolls.join(" + ")} = ${w.amount}`;
        case "damage": return `${w.name} took ${w.amount} damage (${left} left)`;
        case "heal": return `Healed ${w.name} by ${w.amount} (now ${left})`;
        case "temporary": return `Gave ${w.name} ${w.amount} temporary health`;
        case "restore": return `Restored ${w.name} to full health (${w.current})`;
      }
    }
    case "discovery": return `${w.how === "made" ? "Made" : w.how === "changed" ? "Changed" : "Removed"} the discovery ${w.name} in this run`;
    case "reveal": return w.how === "revealed" ? `Revealed ${w.name} to ${w.count === 1 ? "a character" : `${w.count} characters`}` : `Took back ${w.name} from ${w.count === 1 ? "a character" : `${w.count} characters`}`;
    case "moved": return w.put ? `${w.name} was moved` : `${w.name} moved ${w.feet} ft${w.short === "limit" ? ", as far as they could go" : w.short === "near" ? ", as near as there’s a way to" : ""}`;
    case "thing": return `${w.name}: ${w.what} ${w.from} → ${w.to}`;
    case "value": { const said = (v: number | boolean | null) => (v === null ? "not set" : typeof v === "boolean" ? (v ? "yes" : "no") : String(v)); return `${w.name}: ${w.what} ${said(w.from)} → ${said(w.to)}`; }
    // The GM sees what a player's roll came to, never its dice.
    case "rule-roll": return w.how === "asked" ? `${w.name} has a roll to make: ${w.label} (${w.formula})` : w.how === "rolled" ? `${w.name} rolled ${w.label}: ${w.total}` : `You dropped ${w.name}’s ${w.label}: nothing came of it`;
    case "encounter": {
      const who = w.words.join(", ");
      if (w.how === "started") return "An encounter began";
      if (w.how === "ended") return "The encounter is over";
      if (w.how === "order") return `${w.name} comes at ${w.order} in the order`;
      if (w.how === "planned") return `${w.name} plans ${who || "nothing"}`;
      if (w.how === "ready" || w.how === "unready") return `${w.name} is ${w.how === "ready" ? "ready" : "still planning"}`;
      if (w.how === "round") return `Round ${w.round} begins${who ? `, without waiting for ${who}` : ""}`;
      if (w.how === "decided") return `You decided ${w.name} goes first, before ${who}${w.over ? ` (${w.over})` : ""}`;
      if (w.how === "over") return `Round ${w.round} is over${who ? `. Never begun: ${who}` : ""}`;
      return "";
    }
    case "action": {
      if (w.how === "started") return `${w.name}: ${w.what}${w.gave.length ? ` (${w.gave.join(", ")})` : ""}`;
      return `${w.name}: ${w.what} ${w.how === "completed" ? "is done" : w.how === "abandoned" ? "was abandoned, unfinished," : "was interrupted"} after ${w.seconds} ${w.seconds === 1 ? "second" : "seconds"}${w.feet ? `, ${w.feet} ft` : ""}`;
    }
    case "held": return `${w.name} was held for you: ${holdReason(w.cause)}`;
    // F6P6: the old GM log lines (mapTriggers.ts, hazards.ts); what it did comes with F6d.
    case "went-off": return w.kind === "trigger" ? `⚡ ${w.what} (activated by ${w.name}).` : `${w.name} activates ${w.what}.`;
    case "settled": return w.how === "carry-on" ? `${w.name} carried on` : w.how === "stop" ? `${w.name} stopped there` : `You stepped in for ${w.name}${w.note ? `: ${w.note}` : ""}`;
    case "pinged": return `${w.name} pinged a spot`;
    // F6P7 (the old app): the log says only "went to"; reaching and staying aren't shown (inLog).
    case "level-link": return w.how === "reached" ? `${w.name} reached the way to ${w.to}` : w.how === "went" ? `${w.name} went to ${w.to}` : `${w.name} stayed`;
    case "party": return w.how === "joined" ? `${w.name} joined the run` : w.taken ? `${w.name} was taken out of the run` : `${w.name} left the run`;
    // F6c1: a roll asked and rolled (a written check's roll is also logged as the check, with what it revealed).
    // F6c3: the old GM line (hazards.ts:70): "Wren activates Spike pit: agility 14 vs DC 12 (saved); 3 damage, down."
    case "hazard": {
      const parts = [...(w.save ? [`${w.save.attribute} ${w.save.total} vs DC ${w.save.dc}${w.save.saved ? " (saved)" : ""}`] : []), ...(w.amount > 0 ? [`${w.amount} damage${w.down ? ", down" : ""}`] : [])];
      return `${w.name} ${w.dormant ? "activates" : "walks into"} ${w.what}${parts.length ? `: ${parts.join("; ")}` : ""}.`;
    }
    case "roll": return w.how === "asked" ? `Asked ${w.name} for ${rollName(w.roll)}${w.blind ? " (blind)" : ""}` : w.how === "rolled" ? `${w.name} rolled ${w.total} on ${rollName(w.roll)}${w.blind ? " (blind)" : ""}` : "A roll was put away";
    case "check": return `${w.name} rolled ${w.total} on a ${w.roll.replace(/^(skill|attribute):/, "")} check${w.revealed ? "" : ", revealing nothing"}`;
    case "objective-state": return w.how === "assigned" ? `Assigned the objective ${w.name}` : `The objective ${w.name} ${w.how}`;
    case "objective": return `${w.how === "made" ? "Made" : w.how === "changed" ? "Changed" : "Removed"} the objective ${w.name} in this run`;
    case "character": return w.how === "made" ? `Made ${w.name ?? "a character"} in this run` : w.how === "changed" ? `Changed ${w.name ?? "a character"} in this run` : "Gave a character back to the campaign's";
  }
}

/** "Plays version 3", and "Version 4 is available" when there's a newer one (F1 wording). */
export const pinWords = (pinned: number | null, latest: number | null) =>
  [pinned ? `Plays version ${pinned}` : "Plays no published version", latest && latest !== pinned ? `Version ${latest} is available` : ""].filter(Boolean).join(" · ");

/** F6b4b: a ping on the map, as a screen reader says it. */
export const pingWords = (name: string) => `${name} pinged here`;

/** F6b3: why a walk was held, as the GM reads it ("set off the trigger Pressure plate"). */
export function holdReason(c: { kind: "trigger" | "hazard" | "link" | "seen"; name: string }): string {
  switch (c.kind) {
    case "trigger": return `set off the trigger ${c.name}`;
    case "hazard": return `entered the hazard ${c.name}`;
    case "link": return `reached the way to ${c.name}`;
    case "seen": return `saw ${c.name}`;
  }
}
