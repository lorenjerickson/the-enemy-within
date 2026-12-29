/**
 * The app has worlds, campaigns, one group's playing of a campaign, and the people in it, outside any system. A system
 * says nothing of them unless its drawing does: nothing is added to it. A card that says it is one of them is filled in
 * while it's played, in the fields marked for that, until the designer makes a field their own.
 */
export type AppEntity = "world" | "campaign" | "instance" | "player";
type Card = { id: string; app?: AppEntity; rows: { name: string; app?: true }[] };

/** The entity a system has for one of the app's own, and the fields of it the app fills in. */
export const appEntityOf = (b: object, is: AppEntity): { id: string; fills: string[] } | undefined => {
  const card = (b as { diagram?: { cards: Card[] } }).diagram?.cards.find((c) => c.app === is);
  return card && { id: card.id, fills: card.rows.filter((r) => r.app).map((r) => r.name) };
};
