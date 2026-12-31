import type { HeldBlank, HeldList, HeldThing } from "@wanderlust/contracts";
import type { Does } from "@wanderlust/engine/system/light";

export const LAYERS = ["Controls", "Notes", "VFX", "Lighting", "Sounds", "Hazards", "Triggers", "Discoveries", "Tokens", "Structure", "Terrain", "Tiles", "Templates", "Map", "Background"] as const;
export type Layer = (typeof LAYERS)[number];
export type Built = NonNullable<HeldList["can"][number]["structure"]>;
/** Something that can be drawn on the level: in which of its fields, and which field of its own is its line. `full`: there's no room for another. */
export type Kind = { /** Which layer it's in. */ layer: Layer; field: string; is: string; name: string; built?: Built; line: string; /** That field is an area: it's a light, a hazard, a trigger or ground. */ area?: true; /** Its field for what it has of its own on the map: a light's effects, a hazard's triggers. */ parts?: string; /** What it does to the light it's in: it's an effect. */ does?: Does; blanks: HeldBlank[]; full: boolean; /** The world's own of it, that one can be a copy of. */ copies: HeldThing[] };
/** Something drawn: `key` stays the same while it's being saved, `thing` is as it was last saved, and `values` as it is now. */
export type Piece = { key: string; is: string; /** What it's a part of: an effect's light, a trigger's hazard. */ in?: string; thing: HeldThing | null; values: HeldThing["values"] };
