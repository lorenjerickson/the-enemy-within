import type { ItemFields } from "@wanderlust/contracts";

/** The words the item screens show for each value (G3 screen wording). */
export const TYPES: Record<ItemFields["type"], string> = {
  consumable: "Consumable", armor: "Armor", weapon: "Weapon", ingredient: "Ingredient", tool: "Tool", utility: "Utility", container: "Container",
};
export const RARITIES: Record<ItemFields["rarity"], string> = { mundane: "Mundane", uncommon: "Uncommon", rare: "Rare", legendary: "Legendary", unique: "Unique" };
export const QUALITIES: Record<ItemFields["quality"], string> = { crude: "Crude", common: "Common", fine: "Fine", exquisite: "Exquisite", masterwork: "Masterwork" };
export const FIELD_LABELS: Record<keyof ItemFields, string> = {
  name: "Name", type: "Type", description: "Description", image: "Picture", weight: "Weight", value: "Value", rarity: "Rarity", quality: "Quality",
};
export const BLANK_ITEM: ItemFields = { name: "", type: "utility", description: "", image: null, value: 0, rarity: "mundane", quality: "common" };
