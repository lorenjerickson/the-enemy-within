import { z } from "zod";

/** What a world holds, as its system's World entity says: a list for each it has, what can go in it and what's in it. */
const Plain = z.union([z.string().max(4000), z.number(), z.boolean()]).nullable();
/** What's in a field: one value, a list of them, one under each key, or nothing. */
export const HeldValue = z.union([Plain, z.array(Plain), z.record(z.string(), Plain)]);
export type HeldValue = z.infer<typeof HeldValue>;
export const HeldBlank = z.object({
  key: z.string(), label: z.string(),
  /** Null when it holds something that can't be filled in here; `holds` says what. */
  type: z.enum(["number", "text", "yes-no", "dice", "choice", "pick", "media"]).nullable(), holds: z.string(),
  /** A `pick` is the id of something in one of these of World's lists, and one of these entities. `noList`: World has none to pick from. `media` is the id of something in the world's media library. */
  from: z.array(z.object({ key: z.string(), label: z.string() })), of: z.array(z.string()), noList: z.boolean(),
  choices: z.array(z.string()), many: z.boolean(), keys: z.array(z.string()).nullable(), starts: HeldValue,
});
export type HeldBlank = z.infer<typeof HeldBlank>;
export const HeldThing = z.object({ id: z.string(), is: z.string(), what: z.string(), name: z.string(), revision: z.number().int(), values: z.record(z.string(), HeldValue), /** The maps it's placed on. */ onMaps: z.array(z.string()) });
export type HeldThing = z.infer<typeof HeldThing>;
export const HeldList = z.object({ key: z.string(), label: z.string(), can: z.array(z.object({ id: z.string(), name: z.string(), /** It can be put on a map. */ onMap: z.boolean(), blanks: z.array(HeldBlank) })), things: z.array(HeldThing) });
export type HeldList = z.infer<typeof HeldList>;

/** World's own fields and what's in them; nothing in a world whose system has no World of its own. Its revision is 0 until it's first saved. */
export const WorldsOwn = z.object({ own: z.object({ of: z.object({ id: z.string(), name: z.string(), blanks: z.array(HeldBlank) }), thing: HeldThing }).nullable() });
export type WorldsOwn = z.infer<typeof WorldsOwn>;

export const CreateHeld = z.object({ in: z.string(), is: z.string(), values: z.record(z.string(), HeldValue) }).strict();
export type CreateHeld = z.infer<typeof CreateHeld>;
export const ChangeHeld = z.object({ values: z.record(z.string(), HeldValue) }).strict();
export type ChangeHeld = z.infer<typeof ChangeHeld>;

export const WORLD_HOLDS_ROUTES = {
  holds: { method: "GET", path: "/worlds/:w/holds", body: null, answer: z.array(HeldList) },
  add: { method: "POST", path: "/worlds/:w/holds", body: CreateHeld, answer: HeldThing },
  own: { method: "GET", path: "/worlds/:w/holds/own", body: null, answer: WorldsOwn },
  saveOwn: { method: "PUT", path: "/worlds/:w/holds/own", body: ChangeHeld, answer: HeldThing },
  change: { method: "PATCH", path: "/worlds/:w/holds/:id", body: ChangeHeld, answer: HeldThing },
  remove: { method: "DELETE", path: "/worlds/:w/holds/:id", body: null, answer: null },
} as const;
