import type { HeldBlank } from "@wanderlust/contracts";

/** Whether a field is filled in right where it is, by one control. */
export const plain = (b: HeldBlank) => !!b.type && !b.many && !b.keys && !b.leads && ["number", "text", "dice", "choice", "color", "media", "yes-no"].includes(b.type);
