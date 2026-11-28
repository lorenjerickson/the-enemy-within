import { z } from "zod";

/** A positive whole number, as every id is today (SQLite rowids). */
const rowId = z.number().int().positive();

/** Ids, branded so one kind can't be passed where another is meant (a level id where a token id goes). */
export const WorldId = rowId.brand<"WorldId">();
export type WorldId = z.infer<typeof WorldId>;
export const CampaignId = rowId.brand<"CampaignId">();
export type CampaignId = z.infer<typeof CampaignId>;
