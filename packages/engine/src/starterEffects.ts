/**
 * The starter library (Loren, 2026-12-12: no built-in effects): the common conditions (5e's, with this setting's names for
 * Charmed and Petrified) as ordinary effects, written in the same sentences as any other, copied into each world once
 * (services' ensureStarterEffects) and then the GM's to change, copy or delete. Each is made of the building blocks below.
 */
import { NEW_EFFECT_LIFECYCLE, type Duration, type Lifecycle, type Modifier } from "./effects.ts";
import { sentencesOf, type Filled } from "./effectGrammar.ts";
import { DAMAGE_TYPES } from "./actions.ts";
import { ATTRIBUTES } from "./attributes.ts";

/** Building blocks the conditions share (before 2026-11-13 they were catalog effects of their own, with these keys). */
export const CONDITION_PIECES: { key: string; name: string; description: string; modifiers: Modifier[] }[] = [
  { key: "incapacitated", name: "Incapacitated", description: "Can't take actions, bonus actions or reactions.", modifiers: [{ kind: "forbid", what: "actions" }, { kind: "forbid", what: "bonus" }, { kind: "forbid", what: "reactions" }] },
  { key: "immobile", name: "Can't move", description: "Their speed is 0.", modifiers: [{ kind: "forbid", what: "movement" }] },
  { key: "exposed", name: "Exposed", description: "Attacks against them have advantage.", modifiers: [{ kind: "roll", roll: "attacked", mode: "advantage" }] },
  { key: "hampered", name: "Hampered", description: "Their attacks have disadvantage.", modifiers: [{ kind: "roll", roll: "attack", mode: "disadvantage" }] },
  { key: "clumsy", name: "Clumsy", description: "Disadvantage on Agility saves.", modifiers: [{ kind: "roll", roll: "save:agility", mode: "disadvantage" }] },
  { key: "limp", name: "Limp", description: "Fails Might and Agility saves.", modifiers: [{ kind: "autofail", save: "might" }, { kind: "autofail", save: "agility" }] },
  { key: "fear", name: "Fear", description: "Disadvantage on attacks and ability checks.", modifiers: [{ kind: "roll", roll: "attack", mode: "disadvantage" }, ...ATTRIBUTES.map((a): Modifier => ({ kind: "roll", roll: `check:${a}`, mode: "disadvantage" }))] },
  { key: "sickly", name: "Sickly", description: "Disadvantage on attacks and ability checks (poison in the blood).", modifiers: [{ kind: "roll", roll: "attack", mode: "disadvantage" }, ...ATTRIBUTES.map((a): Modifier => ({ kind: "roll", roll: `check:${a}`, mode: "disadvantage" }))] },
  { key: "unseen", name: "Unseen", description: "Invisible: hidden from anyone who can't see invisible things; against them, advantage on their attacks and disadvantage on attacks against them.", modifiers: [{ kind: "sense", sense: "invisible" }] },
  { key: "sightless", name: "Sightless", description: "Sees only what's within 5 ft.", modifiers: [{ kind: "sense", sense: "blind" }] },
  { key: "see-invisible", name: "See invisible", description: "Sees invisible creatures as if they were visible.", modifiers: [{ kind: "sense", sense: "seeinvisible" }] },
  { key: "spellbound", name: "Spellbound", description: "Can't attack whoever put them in this state.", modifiers: [{ kind: "forbid", what: "attack-source" }] },
  { key: "crawling", name: "Crawling", description: "Moves at half speed.", modifiers: [{ kind: "speed", factor: 0.5 }] },
  { key: "rigid", name: "Rigid", description: "Resistant to all damage.", modifiers: DAMAGE_TYPES.map((t): Modifier => ({ kind: "resist", damageType: t, level: "resistant" })) },
];

/** The conditions as the pieces they're made of (each piece's key). */
export const CONDITION_RECIPES: { key: string; name: string; description: string; pieces: string[] }[] = [
  { key: "incapacitated", name: "Incapacitated", description: "Can't act or react.", pieces: ["incapacitated"] },
  { key: "prone", name: "Prone", description: "On the ground: half speed; their attacks have disadvantage, attacks against them advantage.", pieces: ["crawling", "hampered", "exposed"] },
  { key: "restrained", name: "Restrained", description: "Held fast: can't move, attacks hampered, easy to hit, clumsy.", pieces: ["immobile", "hampered", "exposed", "clumsy"] },
  { key: "grappled", name: "Grappled", description: "Held: can't move.", pieces: ["immobile"] },
  { key: "stunned", name: "Stunned", description: "Reeling: can't act, react or move; fails Might and Agility saves; easy to hit.", pieces: ["incapacitated", "immobile", "limp", "exposed"] },
  { key: "paralyzed", name: "Paralyzed", description: "Frozen: can't act, react or move; fails Might and Agility saves; easy to hit.", pieces: ["incapacitated", "immobile", "limp", "exposed"] },
  { key: "unconscious", name: "Unconscious", description: "Out cold: can't act, react or move; fails Might and Agility saves; easy to hit.", pieces: ["incapacitated", "immobile", "limp", "exposed"] },
  { key: "frightened", name: "Frightened", description: "Terrified: disadvantage on attacks and ability checks.", pieces: ["fear"] },
  { key: "blinded", name: "Blinded", description: "Can't see: only perceives what's within 5 ft; their attacks have disadvantage, attacks against them advantage.", pieces: ["sightless", "hampered", "exposed"] },
  { key: "deafened", name: "Deafened", description: "Can't hear (no rules effect yet).", pieces: [] },
  { key: "invisible", name: "Invisible", description: "Unseen: advantage on attacks, attacks against them have disadvantage.", pieces: ["unseen"] },
  { key: "poisoned", name: "Poisoned", description: "Disadvantage on attacks and ability checks.", pieces: ["sickly"] },
  { key: "hypnotized", name: "Hypnotized", description: "Entranced (5e Charmed): can't attack whoever hypnotized them.", pieces: ["spellbound"] },
  { key: "catatonic", name: "Catatonic", description: "Locked rigid (5e Petrified, minus the stone): can't act, react or move; fails Might and Agility saves; easy to hit; resists all damage.", pieces: ["incapacitated", "immobile", "limp", "exposed", "rigid"] },
];

/** The conditions, each with every rule of its pieces. */
export const CONDITIONS: { key: string; name: string; description: string; modifiers: Modifier[] }[] = CONDITION_RECIPES.map((c) => ({
  key: c.key, name: c.name, description: c.description, modifiers: c.pieces.flatMap((k) => CONDITION_PIECES.find((p) => p.key === k)?.modifiers ?? []),
}));

/** How long a starter condition lasts until the GM says otherwise: a minute (10 rounds). */
export const STARTER_DURATION: Duration = { n: 1, unit: "minutes" };

/** A starter effect as it's copied into a world: its name, description, rules as sentences, duration and lifecycle. */
export type StarterEffect = { name: string; description: string; rules: Filled[]; duration: Duration } & Lifecycle;

/** The starter library: every condition, its rules written as the sentences that say them. */
export const STARTER_EFFECTS: StarterEffect[] = CONDITIONS.map((e) => ({
  name: e.name, description: e.description, rules: sentencesOf(e.modifiers), duration: STARTER_DURATION, ...NEW_EFFECT_LIFECYCLE,
}));
