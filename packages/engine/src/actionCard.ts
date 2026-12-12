// An action's saved fields, what a round plan uses of them, and its card: what it does, in a player's words. Ported from
// the frozen app (legacy/apps/web/lib/actionCard.ts and actionSummary.ts) for F2b; an action now names its effects.
import type { Boost, DamageType, DurationUnit, RollGrant, RollMode } from "./actions.ts";
import { areaFires, NO_SAVE_DC, type AreaShape } from "./aoe.ts";
import type { Attribute } from "./attributes.ts";
import { describeEffect, lingers, modifiersOf, type Effect } from "./effects.ts";
import type { VfxKind } from "./looks.ts";
import type { UsableAction } from "./roundPlan.ts";
import { describeTargeting, type TargetCount, type TargetWho } from "./sides.ts";
import { describeStatus, type ActionStatuses, type Status } from "./status.ts";

/** An action as authored (F2b's ActionFields): the frozen app's action, with its effects named. */
export interface ActionFields {
  name: string;
  description: string;
  kind: "action" | "bonus" | "reaction" | "free";
  seconds: number;
  roll: RollMode;
  attack: string | null;
  damage: string | null;
  damageType: DamageType | "";
  boosts: Boost[];
  rollGrants: RollGrant[];
  durationAmount: number;
  durationUnit: DurationUnit;
  rangeFt: number;
  areaShape: AreaShape | "";
  areaFt: number;
  saveDc: number;
  saveAttr: Attribute;
  saveHalf: boolean;
  areaLasts: boolean;
  areaAt: "" | "self";
  areaFires: string;
  targetWho: TargetWho;
  targetCount: TargetCount;
  targetN: number;
  targets: "" | "self" | "others" | "anyone";
  effects: { name: string; on: "self" | "target" }[];
}

/** A new action's fields before the interview fills them. */
export const NEW_ACTION: ActionFields = {
  name: "", description: "", kind: "action", seconds: 2, roll: "normal", attack: null, damage: null, damageType: "",
  boosts: [], rollGrants: [], durationAmount: 1, durationUnit: "minute", rangeFt: 5, areaShape: "", areaFt: 0,
  saveDc: NO_SAVE_DC, saveAttr: "agility", saveHalf: true, areaLasts: false, areaAt: "", areaFires: "",
  targetWho: "", targetCount: "one", targetN: 1, targets: "", effects: [],
};

/** How long an action's effect lasts, in game minutes (a round is 6 s; rests count as 1 and 8 hours); 0 = instant. */
export function durationMinutes(amount: number, unit: string): number {
  const per: Record<string, number> = { round: 0.1, turn: 0.1, minute: 1, hour: 60, day: 1440, "short rest": 60, "long rest": 480 };
  return (per[unit] ?? 0) * Math.max(1, amount);
}

/** How a lasting area looks, from its damage type. */
export const lookOf = (type: string): VfxKind =>
  type === "fire" ? "fire" : type === "lightning" ? "lightning" : type === "cold" ? "snow" : type === "thunder" ? "wind"
  : type === "poison" ? "poison" : type === "acid" ? "acid" : type === "necrotic" ? "necrotic" : type === "radiant" ? "radiant"
  : type === "psychic" ? "psychic" : type === "force" ? "force" : "fog";

/** The statuses an action leaves (on whoever uses it, and on its target), lasting its duration (instant: 1 round). */
function statusesOf(a: ActionFields, effectOf: (name: string) => Effect | undefined): { statuses?: ActionStatuses } {
  const on = (who: "self" | "target"): Status | undefined => {
    const boosts = a.boosts.filter((b) => (b.on ?? "self") === who), grants = a.rollGrants.filter((g) => (g.on ?? "self") === who);
    const effects = a.effects.filter((c) => c.on === who).flatMap((c) => effectOf(c.name) ?? []);
    return boosts.length || grants.length || effects.length ? { source: a.name, boosts, grants, ...(effects.length ? { effects } : {}) } : undefined;
  };
  const self = on("self"), target = on("target");
  if (!self && !target) return {};
  return { statuses: { ...(self ? { self } : {}), ...(target ? { target } : {}), minutes: durationMinutes(a.durationAmount, a.durationUnit) || 0.1 } };
}

/** An action as a round plan (and the player's card) needs it. itemRange: an item's reach, for an action with no range of its own. */
export function usableOf(a: ActionFields, effectOf: (name: string) => Effect | undefined, itemRange = 5): UsableAction {
  return {
    id: 0, name: a.name, description: a.description, damageType: a.damageType || undefined, ...(a.kind !== "action" ? { kind: a.kind } : {}), seconds: a.seconds,
    range: Math.max(1, Math.round((a.rangeFt || itemRange) / 5)), attack: a.attack, damage: a.damage, roll: a.roll,
    ...(a.areaShape && a.areaFt > 0
      ? { area: { shape: a.areaShape, ft: a.areaFt, dc: a.saveDc, save: a.saveAttr, half: a.saveHalf, minutes: a.areaLasts ? durationMinutes(a.durationAmount, a.durationUnit) || 0.1 : 0, look: lookOf(a.damageType), fires: areaFires(a.areaFires), ...(a.areaShape === "circle" && a.areaAt === "self" ? { at: "self" as const } : {}) } }
      : {}),
    ...statusesOf(a, effectOf),
    ...((): { targets: "self" | "others" | "anyone"; self?: true } => {
      // Who it can be used on: as the GM set it, else others if it does damage or affects a target, else themselves.
      const auto = !a.damage && !a.boosts.some((b) => b.on === "target") && !a.rollGrants.some((g) => g.on === "target") && !a.effects.some((c) => c.on === "target") ? "self" : "others";
      const targets = a.kind === "reaction" ? "self" : a.areaShape ? "others" : a.targets || auto; // a reaction readies something on its user
      return targets === "self" ? { targets, self: true } : { targets };
    })(),
    targeting: { who: a.targetWho, count: a.targetCount, n: a.targetN },
  };
}

const lasting = (minutes: number) => (minutes <= 0.1 ? "until the end of the round" : minutes < 1 ? `for ${Math.round(minutes * 10)} rounds` : minutes < 60 ? `for ${minutes} minute${minutes === 1 ? "" : "s"}` : `for ${Math.round(minutes / 60)} hour${minutes === 60 ? "" : "s"}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const feet = (squares: number) => `within ${Math.max(1, squares) * 5} feet`;
const seconds = (s: number) => (s === 1 ? "1 second" : `${s} seconds`);
/** An effect that only lands once (an instant heal): read as what it does, not by name. */
const once = (c: Effect) => !lingers(c) && modifiersOf(c).length > 0;
const an = (w: string) => (/^[aeiou]/i.test(w) ? `an ${w}` : `a ${w}`);
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** Catalog wording made plain: "+1d4 persuasion (skill)" → "+1d4 Persuasion". */
const plainly = (s: string) => s.replace(/ \((attribute|skill)\)/g, "").replace(/ on their /g, " on ").replace(/([+-][\dd]+) ([a-z]+)/g, (_, n, w) => `${n} ${w === "defense" || w === "damage" ? w : cap(w)}`);

/** What a named effect does, and its save as it lands (if any), in plain words, for `on` (you / the target / them …). */
export function effectParts(c: Effect, on = "them"): { how: string; save: string } {
  const [effects = "", ...more] = describeEffect(c).split(" · ");
  const you = on === "you";
  const parts = plainly(effects).split(", ").filter(Boolean).map((p) => (you ? p.replace(/\bthem\b/g, "you").replace(/\btheir\b/g, "your").replace(/\bthey\b/g, "you") : p));
  const how = parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  const time = more.find((m) => /^\d+ (rounds?|seconds?|minutes?|hours?|days?|weeks?)$/.test(m));
  const saver = you ? "you make" : on === "them" ? "they make" : "it makes";
  let save = "";
  const other = more.filter((m) => m !== time).filter((m) => {
    const x = m.match(/^(\w+) DC (\d+) when applied (negates|halves it)$/);
    if (!x) return true;
    save = x[3] === "negates" ? `unless ${saver} ${an(x[1]!)} save (DC ${x[2]})` : `(half as long if ${saver} ${an(x[1]!)} save, DC ${x[2]})`;
    return false;
  });
  return { how: [how + (time ? ` for ${time}` : ""), ...other].filter(Boolean).join("; "), save };
}

/** What a status does to `on` ("you", "the target", "them", "one creature"), as verb phrases: heals, harms, effects put on, boosts. */
function does(s: ActionStatuses["self"], on: string, minutes: number): string[] {
  if (!s) return [];
  const out: string[] = [];
  const heal = s.boosts.filter((x) => x.target === "health").map((x) => x.value.replace(/^\+/, ""));
  if (heal.length) out.push(`heals ${on} for ${heal.join(" + ")}`);
  const rest = { boosts: s.boosts.filter((x) => x.target !== "health"), grants: s.grants };
  if (rest.boosts.length || rest.grants.length) out.push(`gives ${on} ${plainly(describeStatus(rest))} ${lasting(minutes)}`);
  const effects = s.effects ?? [];
  // An effect that only lands once (a healing draught) reads as what it does; one that stays, by its name.
  for (const c of effects.filter(once)) {
    for (const m of modifiersOf(c)) {
      if (m.kind === "instant") out.push(m.heal ? `heals ${on} for ${m.value}` : `deals ${m.value}${m.damageType ? ` ${m.damageType}` : ""} damage to ${on}`);
      else out.push(`${describeEffect(c)} (${on})`);
    }
  }
  // An effect that stays reads by name, then its save, then what it does: "applies Webbed to the target unless it
  // makes a Might save (DC 15): can't move…".
  const pronoun = on === "you" ? "you" : on === "them" ? "them" : on;
  for (const c of effects.filter((c) => !once(c))) {
    const { how, save } = effectParts(c, on === "you" ? "you" : on === "them" ? "them" : "it");
    out.push(`applies ${c.name} to ${pronoun}${save ? ` ${save}` : ""}${how ? `: ${how}` : ""}`);
  }
  return out;
}

/** The card: one or two plain sentences of what the action does and how long it takes, as the player reads it. */
export function actionSentence(g: UsableAction): string {
  const t = g.targeting && (g.targeting.count !== "one" || g.targeting.who) ? g.targeting : undefined;
  const who = t ? describeTargeting(t, !!g.area).replace(/ in (range|its area)$/, "") : g.targets === "anyone" ? "one target creature" : "one creature";
  const dmg = g.damage ? `${g.damage}${g.damageType ? ` ${g.damageType}` : ""} damage` : "";
  const st = g.statuses, minutes = st?.minutes ?? 0.1;
  const mine = does(st?.self, "you", minutes);
  const out: string[] = [];
  if (g.area) {
    const size = `${g.area.ft}-foot ${g.area.shape === "circle" ? "radius" : g.area.shape}`;
    out.push(g.area.shape !== "circle" ? `Fills a ${size} from you.` : g.area.at === "self" ? `Fills a ${size} around where you stand.` : `Fills a ${size} up to ${g.range * 5} feet away.`);
    const caught = t ? cap(who) : "Everyone";
    const save = `${an(cap(g.area.save))} save (DC ${g.area.dc})`;
    const theirs = does(st?.target, "them", minutes);
    const many = !!t && t.count !== "one";
    if (g.area.dc >= NO_SAVE_DC) { // an area only decides who is caught
      if (dmg) out.push(`${caught} in it ${many ? "take" : "takes"} ${dmg}.`);
      if (theirs.length) out.push(dmg ? `It also ${list(theirs)}.` : `${cap(list(theirs))}.`.replace(/ them\b/g, ` ${caught.toLowerCase()} in it`));
    } else {
      if (dmg) out.push(`${caught} in it ${many ? "make" : "makes"} ${save} or ${many ? "take" : "takes"} ${dmg}${g.area.half ? ", half on a success" : ""}.`);
      else out.push(`${caught} in it ${many ? "make" : "makes"} ${save}${theirs.length ? `; on a failure it ${list(theirs)}` : ""}.`);
      if (dmg && theirs.length) out.push(`A failed save also ${list(theirs)}.`);
    }
    if (g.area.minutes) out.push(`The area stays ${lasting(g.area.minutes)}, catching whoever is in it.`);
  } else if (g.self) {
    // A reaction readying one effect whose trigger does the reacting: lead with what sets it off.
    const readied = (st?.self?.effects ?? []).filter((c) => !once(c));
    const trigger = g.kind === "reaction" && readied.length === 1 && !st?.self?.boosts.length ? effectParts(readied[0]!, "you").how : "";
    if (/^when /.test(trigger)) return `As a reaction, ${trigger.replace(" (reaction)", "")} (${readied[0]!.name}). Takes ${seconds(g.seconds)}.`;
    out.push(mine.length ? `${cap(list(mine))}.` : "Used on yourself.");
  } else if (dmg) {
    const bonus = [g.attack ? (/^[+-]/.test(g.attack) ? g.attack : `+${g.attack}`) : "", g.roll !== "normal" ? `with ${g.roll}` : ""].filter(Boolean).join(", ");
    out.push(`On a successful attack roll${bonus ? ` (${bonus})` : ""}, strikes ${who} ${feet(g.range)} for ${dmg}.`);
    const theirs = does(st?.target, "the target", minutes);
    if (theirs.length) out.push(`A hit also ${list(theirs)}.`);
  } else {
    const theirs = does(st?.target, `${who} ${feet(g.range)}`, minutes);
    const resisted = (st?.target?.effects ?? []).some((c) => !once(c) && c.applySaveAttr);
    const said = cap(list(theirs));
    out.push(!theirs.length ? `Used on ${who} ${feet(g.range)}.` : resisted ? `${said}.` : said.includes(":") ? `${said}. No roll needed.` : `${said}, no roll needed.`);
  }
  if (mine.length && !g.self) out.push(`It also ${list(mine)}.`);
  out.push(`Takes ${seconds(g.seconds)}.`);
  const text = out.join(" ");
  const as = g.kind === "reaction" ? "a reaction" : g.kind === "bonus" ? "a bonus action" : g.kind === "free" ? "a free action" : "";
  return as ? `As ${as}: ${text.charAt(0).toLowerCase()}${text.slice(1)}` : text;
}

/** An action's card from its fields, its effects found by name (an effect that isn't there is left out). */
export const actionCard = (a: ActionFields, effectOf: (name: string) => Effect | undefined, itemRange = 5) => actionSentence(usableOf(a, effectOf, itemRange));
