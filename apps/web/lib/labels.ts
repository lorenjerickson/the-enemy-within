import type { ItemFields, MediaKind, MediaUse } from "@wanderlust/contracts";

/** The words the item screens show for each value (G3 screen wording). */
export const TYPES: Record<ItemFields["type"], string> = {
  consumable: "Consumable", armor: "Armor", weapon: "Weapon", ingredient: "Ingredient", tool: "Tool", utility: "Utility", container: "Container",
};
export const RARITIES: Record<ItemFields["rarity"], string> = { mundane: "Mundane", uncommon: "Uncommon", rare: "Rare", legendary: "Legendary", unique: "Unique" };
export const QUALITIES: Record<ItemFields["quality"], string> = { crude: "Crude", common: "Common", fine: "Fine", exquisite: "Exquisite", masterwork: "Masterwork" };
export const FIELD_LABELS: Record<keyof ItemFields, string> = {
  name: "Name", type: "Type", description: "Description", image: "Image", effectsRevealedBy: "Effects secret until", weight: "Weight", value: "Value", rarity: "Rarity", quality: "Quality",
  durability: "Durability", defense: "Defense dice", damage: "Damage dice", attack: "To-hit", rangeFt: "Range", hands: "Held in", slots: "Equipment slots",
  stackable: "Stackable", maxStack: "Max stack", capacity: "Capacity", size: "Size", effects: "Effects while equipped", actions: "Actions",
};
export const BLANK_ITEM: ItemFields = { name: "", type: "utility", description: "", image: null, value: 0, rarity: "mundane", quality: "common" };

/** The media screens' words (G6 screen wording). */
export const KIND_FILTERS: Record<MediaKind, string> = { image: "Images", audio: "Audio", video: "Video" };
export const KIND_NAMES: Record<MediaKind, string> = { image: "Image", audio: "Audio", video: "Video" };
export const USE_FILTERS: Partial<Record<MediaUse, string>> = {
  portrait: "Portraits", token: "Tokens", background: "Backgrounds", map: "Maps", tile: "Tiles", ambient: "Ambient sound",
};

/** A creature's types, in words (F2d); here so server pages can read them (a client module's constants can't be). */
export const CREATURE_TYPES: Record<import("@wanderlust/contracts").CreatureFields["type"], string> = { humanoid: "Humanoid", beast: "Beast", aquatic: "Aquatic", elemental: "Elemental" };
