import { asSpeed } from "@/lib/speed";
import { CREATURE_TYPES, type CreatureType } from "@/lib/creatureTypes";
import { EQUIP_SLOTS } from "@/lib/itemTypes";
import { type Creature, type Equipment } from "@/lib/catalog";
import { listItems } from "@/lib/db/items";
import { imageFromForm } from "@/lib/images";
import { isDiceFormula } from "@/lib/itemTypes";
import { MOVEMENT_TYPES, type Movement } from "@/lib/creatureTypes";
import { ATTRIBUTES, MAX_SCORE, MIN_SCORE, POINT_BUY_BUDGET, pointBuySpent, type Attributes } from "@/lib/attributes";
import { currentScope } from "@/lib/services";
import { pinOf } from "@/lib/db/versions";

/** Reads and validates CreatureForm fields (shared by creatures and characters). */
export async function parseCreatureForm(formData: FormData): Promise<Omit<Creature, "id">> {
  const text = (k: string) => String(formData.get(k) ?? "").trim();
  const type = text("type") as CreatureType;
  if (!CREATURE_TYPES.includes(type)) throw new Error("Invalid creature type");
  const health = text("health").toLowerCase().replace(/\s/g, "");
  if (!isDiceFormula(health)) throw new Error("Invalid health dice formula");
  const height = Number(text("height") || 1.8);
  if (!(height >= 0.05 && height <= 50)) throw new Error("Invalid height");

  const attributes = Object.fromEntries(ATTRIBUTES.map((k) => [k, Number(formData.get(k))])) as Attributes;
  for (const k of ATTRIBUTES) {
    const v = attributes[k];
    if (!Number.isInteger(v) || v < MIN_SCORE || v > MAX_SCORE) throw new Error(`Invalid ${k} score`);
  }
  if (text("method") === "pointbuy" && pointBuySpent(attributes) > POINT_BUY_BUDGET) {
    throw new Error("Point buy budget exceeded");
  }

  const movement = Object.fromEntries(
    MOVEMENT_TYPES.map((m) => [m, asSpeed({ value: Math.max(0, Number(formData.get(`move:${m}`)) || 0), dist: formData.get(`move:${m}:dist`) ?? "ft", per: formData.get(`move:${m}:per`) ?? "s" })])
  ) as Movement;

  const items = new Map(listItems(pinOf(currentScope())).map((i) => [i.id, i]));
  const equipment: Equipment = {};
  for (const slot of EQUIP_SLOTS) {
    if (formData.get(`slot:${slot}`) !== "on") continue;
    const itemId = Number(formData.get(`item:${slot}`)) || null;
    if (itemId !== null && !items.get(itemId)?.slots.includes(slot)) {
      throw new Error(`Item ${itemId} cannot be equipped in ${slot}`);
    }
    equipment[slot] = itemId;
  }
  // Something held in both hands leaves no hand for anything else.
  for (const [hand, other] of [["main hand", "off hand"], ["off hand", "main hand"]] as const) {
    const held = equipment[hand] ? items.get(equipment[hand]!) : undefined;
    const otherId = equipment[other];
    if (held?.hands === 2 && otherId && otherId !== held.id) throw new Error(`${held.name} needs both hands; take ${items.get(otherId)?.name ?? "the other item"} out of the ${other}`);
  }

  return {
    name: text("name"),
    description: text("description"),
    image: await imageFromForm(formData, "creature", text("name")),
    tokenOverhead: await imageFromForm(formData, "token", `${text("name")} (overhead token)`, "tokenOverhead"),
    tokenSide: await imageFromForm(formData, "token", `${text("name")} (side token)`, "tokenSide"),
    type,
    attributes,
    equipment,
    health,
    height,
    movement,
  };
}
