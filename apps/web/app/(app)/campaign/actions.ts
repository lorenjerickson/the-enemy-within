"use server";

import { has } from "@tew/services/access";

import { AREA_SHAPES, areaFires, type AreaShape } from "@/lib/aoe";
import { ATTRIBUTES, type Attribute } from "@/lib/attributes";

import { revalidatePath } from "next/cache";
import { requireGm, requireUser } from "@/lib/auth";
import { currentScope, services } from "@/lib/services";
import { addAsset, type AssetUsage } from "@/lib/db/media";
import { ACTION_TARGETS, type ActionTargets } from "@/lib/db/catalog";
import type { ActionGrantor, ActionId } from "@tew/domain";
import type { ActionFields } from "@tew/services/catalog";
import { generateImage } from "@/lib/images";
import { DAMAGE_TYPES, DURATION_UNITS, ROLL_MODES, type Boost, type DamageType, type RollGrant, isRollKind, type DurationUnit, type RollMode } from "@/lib/actions";
import { isModifierTarget } from "@/lib/modifiers";
import { isDiceFormula, isModifierFormula } from "@/lib/itemTypes";
import { withCopies } from "@/lib/db/effects";
import { retune } from "@/lib/effectCopy";
import type { Effect } from "@tew/engine/effects";

export type ArtworkKind = "item" | "creature" | "texture" | "map" | "tile" | "overhead token" | "side token";

/** Asset library usage that each kind of generated artwork is filed under. */
const USAGE: Record<ArtworkKind, AssetUsage> = {
  item: "item", creature: "creature", texture: "background", map: "map", tile: "tile", "overhead token": "token", "side token": "token",
};

const PROMPTS: Record<ArtworkKind, string> = {
  item: "Illustration of a single item for a dark fantasy roleplaying game, centered on a plain background.",
  creature: "Illustration of a creature for a dark fantasy roleplaying game, full body, dramatic lighting.",
  map: "Map artwork for a location in a dark fantasy roleplaying game, no text.",
  tile: "Single square top-down map tile for a tabletop battle map, fills the whole frame, no border, no text.",
  texture: "Seamless, tileable top-down texture for a tabletop battle map, evenly lit, no objects or borders.",
  "overhead token":
    "Round token for a tabletop battle map: one creature seen directly from above, centred and filling a circle, transparent background, no text.",
  "side token":
    "Side-on full-body figure of one creature for a side-view game map, standing, facing right, feet at the bottom edge, transparent background, no text.",
};

export async function generateArtwork(
  kind: ArtworkKind,
  name: string,
  description: string
): Promise<{ url?: string; error?: string }> {
  // Players may make art for the character they're creating; everything else is the GM's.
  const user = await requireUser();
  if (!has(user, "gm") && !["creature", "overhead token", "side token"].includes(kind)) throw new Error("Not allowed");
  try {
    const url = await generateImage(`${PROMPTS[kind]} ${kind[0].toUpperCase() + kind.slice(1)}: ${name}. ${description}`, {
      token: kind.endsWith("token"),
    });
    const assetName = kind === "texture" || kind === "map" ? description.slice(0, 60) : kind.endsWith("token") ? `${name} (${kind})` : name;
    addAsset({ name: assetName, type: "image", usage: USAGE[kind], url });
    return { url };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/** Page that shows a grantor's actions, refreshed after changes. */
const GRANTOR_PAGES: Record<ActionGrantor["kind"], string> = {
  rank: "/campaign/professions/ranks",
  item: "/campaign/items",
  creatureKind: "/campaign/creatures",
};
const grantorPath = (by: ActionGrantor) => `${GRANTOR_PAGES[by.kind]}/${by.id}`;

/** Creates the action when actionId is null, otherwise updates it. */
export async function submitAction(by: ActionGrantor, actionId: number | null, formData: FormData) {
  await requireGm();
  const text = (k: string) => String(formData.get(k) ?? "").trim();
  const compact = (k: string) => text(k).toLowerCase().replace(/\s/g, "");
  const roll = text("roll") as RollMode;
  if (!ROLL_MODES.includes(roll)) throw new Error("Invalid roll mode");
  const attack = compact("attack") || null;
  if (attack && !isModifierFormula(attack)) throw new Error("Invalid to-hit modifier");
  const damage = compact("damage") || null;
  if (damage && !isDiceFormula(damage)) throw new Error("Invalid damage dice");
  const damage_type = text("damage_type") as DamageType | "";
  if (damage_type && !DAMAGE_TYPES.includes(damage_type)) throw new Error("Invalid damage type");

  // Boosts and roll effects for whoever uses the action, and (fields prefixed "target_") for who it's used on.
  const boosts = [...parseBoosts(formData, "", "self"), ...parseBoosts(formData, "target_", "target")];
  const roll_grants = [...parseGrants(formData, "", "self"), ...parseGrants(formData, "target_", "target")];
  const duration_unit = text("duration_unit") as DurationUnit;
  if (!DURATION_UNITS.includes(duration_unit)) throw new Error("Invalid duration unit");
  const duration_amount = Math.max(1, Math.round(Number(formData.get("duration_amount")) || 1));

  const postedCopies = (() => { try { return JSON.parse(String(formData.get("effect_copies") ?? "{}")) as Record<string, Effect>; } catch { return {}; } })();
  services.actions.save(currentScope(), actionId as ActionId | null, by, <ActionFields>{ // the form's ids, as the domain's
    name: text("name"),
    description: text("description"),
    roll,
    attack,
    damage,
    damageType: damage_type,
    radius: Math.max(0, Number(formData.get("radius")) || 0),
    split: formData.get("split") === "on",
    seconds: Math.min(6, Math.max(0.5, Number(formData.get("seconds")) || 2)),
    rangeFt: Math.max(0, Number(formData.get("range_ft")) || 0), // 0: an item's action uses the item's range (else within reach)
    targetWho: (["", "friendly", "enemy"] as const).find((w) => w === formData.get("target_who")) ?? "",
    targetCount: (["one", "exactly", "upto", "all"] as const).find((c) => c === formData.get("target_count")) ?? "one",
    targetN: Math.max(1, Math.round(Number(formData.get("target_n")) || 1)),
    kind: (["bonus", "reaction", "free"] as const).find((k) => k === formData.get("kind")) ?? "action",
    targets: (ACTION_TARGETS as readonly string[]).includes(String(formData.get("targets"))) ? (String(formData.get("targets")) as ActionTargets) : "",
    ...areaFields(formData),
    areaAt: formData.get("area_at") === "self" ? "self" : "",
    boosts,
    rollGrants: roll_grants,
    durationAmount: duration_amount,
    durationUnit: duration_unit,
    // Each effect a copy (backlog W): kept ones keep theirs, new ones are copied from the catalog as it is now.
    // A copy tuned in the form: only what a copy may change is taken from it (retune), onto the copy so far.
    effects: withCopies((["self", "target"] as const).flatMap((on) => formData.getAll(`effect_${on}`).map((v) => ({ id: Number(v), on })).filter((c) => Number.isInteger(c.id) && c.id > 0)),
      actionId === null ? [] : services.actions.actions(currentScope(), by).find((x) => x.id === actionId)?.effects ?? [], (was, now) => was.id === now.id && (was as { on?: string }).on === now.on)
      .map((c) => { const sent = postedCopies[`${c.on}:${c.id}`]; return sent && c.copy ? { ...c, copy: retune(c.copy, sent) } : c; }),
  });
  revalidatePath(grantorPath(by));
}

export async function deleteAction(by: ActionGrantor, actionId: number) {
  await requireGm();
  services.actions.remove(currentScope(), actionId as ActionId);
  revalidatePath(grantorPath(by));
}

/** An action's area (shape, size, save) from its form; no shape = a single-target action. */
function areaFields(formData: FormData) {
  const shape = String(formData.get("area_shape") ?? "");
  const attr = String(formData.get("save_attr") ?? "agility");
  return {
    areaShape: (AREA_SHAPES as readonly string[]).includes(shape) ? (shape as AreaShape) : ("" as const),
    areaFt: Math.max(0, Number(formData.get("area_ft")) || 0),
    saveDc: Math.max(1, Math.round(Number(formData.get("save_dc")) || 12)),
    saveAttr: (ATTRIBUTES as readonly string[]).includes(attr) ? (attr as Attribute) : ("agility" as const),
    saveHalf: formData.get("save_half") === "on",
    areaLasts: formData.get("area_lasts") === "on",
    areaFires: areaFires(formData.getAll("area_fires").map(String).join(",")).join(","),
  };
}

function parseBoosts(formData: FormData, prefix: string, on: "self" | "target"): Boost[] {
  const values = formData.getAll(`${prefix}boost_value`).map((v) => String(v).toLowerCase().replace(/\s/g, ""));
  return formData.getAll(`${prefix}boost_target`).flatMap((t, i): Boost[] => {
    const target = String(t);
    let value = values[i] ?? "";
    if (!target || !value) return []; // incomplete rows are dropped
    if (!isModifierTarget(target)) throw new Error("Invalid boost target");
    if (!isModifierFormula(value)) throw new Error("Invalid boost value");
    if (/^\d/.test(value)) value = `+${value}`;
    return [{ target, value, on }];
  });
}

function parseGrants(formData: FormData, prefix: string, on: "self" | "target"): RollGrant[] {
  const modes = formData.getAll(`${prefix}grant_mode`).map(String);
  return formData.getAll(`${prefix}grant_roll`).flatMap((r, i): RollGrant[] => {
    const roll = String(r);
    const mode = modes[i];
    if (!roll || !mode) return [];
    if (!isRollKind(roll)) throw new Error("Invalid roll kind");
    if (mode !== "advantage" && mode !== "disadvantage") throw new Error("Invalid roll mode");
    return [{ roll, mode, on }];
  });
}
