import { z } from "zod";

/** What every authored kind's answer carries, shared so the kinds' files can use each other (F2c). Zod only. */

/** The revision an artifact was folded from, sent back as `If-Match` when changing it (API-9). */
export const Revision = z.number().int().nonnegative();

/** Where a campaign's artifact comes from: the world (through the pin), the campaign, or the world changed here. */
export const Origin = z.enum(["world", "campaign", "changed-here", "run"]);
export type Origin = z.infer<typeof Origin>;
