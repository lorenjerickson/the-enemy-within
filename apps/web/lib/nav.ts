import type { IconName } from "@wanderlust/ui";

// The shell's navigation (U0, U2): each level's items in U0's order, on today's routes. An item is current when the
// path is under any of its routes; an item with tabs shows them in the page header.

export type Tab = { label: string; href: string };
export type Item = { key: string; label: string; icon: IconName; href: string; under: string[]; tabs?: Tab[] };

const item = (key: string, label: string, icon: IconName, base: string, paths: string[], tabs?: [string, string][]): Item => ({
  key, label, icon, href: `${base}/${paths[0]}`, under: paths.map((p) => `${base}/${p}`),
  ...(tabs ? { tabs: tabs.map(([l, p]) => ({ label: l, href: `${base}/${p}` })) } : {}),
});

/** The areas that hold Turn of the Century's own things: not in a world on a system of the designer's own. */
const CENTURY = ["bestiary", "items", "characters", "professions", "effects", "rules"];

/** A world's navigation: Atlas, Bestiary, Items, Characters, Professions, Effects, Rules, Discoveries, Objectives, Media, Campaigns. `holds`: the lists its system's World entity has, each with its own page after Atlas. */
export function worldNav(w: string, ownSystem = false, holds: { key: string; label: string }[] = []): Item[] {
  const b = `/worlds/${w}`;
  const all = [
    item("atlas", "Atlas", "map", b, ["maps"]),
    item("bestiary", "Bestiary", "ghost", b, ["creatures"]),
    item("items", "Items", "box", b, ["items"]),
    // C1a (Loren: "Professions deserve their own navigation entry"): the world's characters, and its professions.
    item("characters", "Characters", "user", b, ["characters"]),
    item("professions", "Professions", "crown", b, ["professions"]),
    item("effects", "Effects", "zap", b, ["effects"]),
    item("rules", "Rules", "branch", b, ["actions", "scripts"], [["Actions", "actions"], ["Scripts", "scripts"]]),
    item("discoveries", "Discoveries", "eye", b, ["discoveries"]),
    item("objectives", "Objectives", "flag", b, ["objectives"]),
    item("media", "Media", "image", b, ["media"]),
    item("campaigns", "Campaigns", "book", b, ["campaigns"]),
  ];
  const own = holds.map((l) => item(`holds-${l.key}`, l.label, "list", b, [`holds/${l.key}`]));
  return ownSystem ? [all[0]!, ...own, ...all.slice(1).filter((i) => !CENTURY.includes(i.key))] : all;
}

/** A campaign's navigation: its own areas, Players and Runs. `holds`: the lists its system's Campaign entity has, then World's, for its copy of the world. With characters among them, those the players made the app's way are with the players. */
export function campaignNav(w: string, c: string, holds: { key: string; label: string; characters?: true }[] = []): Item[] {
  const own = holds.some((l) => l.characters);
  const b = `/worlds/${w}/campaigns/${c}`;
  return [
    item("atlas", "Atlas", "map", b, ["maps"]),
    ...holds.map((l) => item(`holds-${l.key}`, l.label, "list", b, [`holds/${l.key}`])),
    item("bestiary", "Bestiary", "ghost", b, ["creatures"]),
    item("items", "Items", "box", b, ["items"]),
    ...(own ? [] : [item("characters", "Characters", "user", b, ["characters", "professions"], [["Catalog", "characters"], ["Professions", "professions"]])]),
    own ? item("players", "Players", "users", b, ["players", "characters"], [["Players", "players"], ["Their characters", "characters"]]) : item("players", "Players", "users", b, ["players"]),
    item("effects", "Effects", "zap", b, ["effects"]),
    item("rules", "Rules", "branch", b, ["actions", "scripts"], [["Actions", "actions"], ["Scripts", "scripts"]]),
    item("discoveries", "Discoveries", "eye", b, ["discoveries"]),
    item("objectives", "Objectives", "flag", b, ["objectives"]),
    item("runs", "Runs", "play", b, ["runs"]),
  ];
}

/** A run's navigation: Map, Characters, Discoveries, Objectives. */
export function runNav(w: string, c: string, r: string): Item[] {
  const b = `/worlds/${w}/campaigns/${c}/runs/${r}`;
  return [
    item("map", "Map", "map", b, ["map"]),
    item("characters", "Characters", "user", b, ["characters"]),
    item("discoveries", "Discoveries", "eye", b, ["discoveries"]),
    item("objectives", "Objectives", "flag", b, ["objectives"]),
  ];
}

/** Setup (Q1): users and roles, invitations. */
export function setupNav(): Item[] {
  return [
    { key: "users", label: "Users and roles", icon: "users", href: "/users", under: ["/users"] },
    { key: "invite", label: "Invitations", icon: "mail", href: "/invite", under: ["/invite"] },
  ];
}

const under = (path: string, route: string) => path === route || path.startsWith(`${route}/`);

/** The item the path is under, if any. */
export const currentItem = (items: Item[], path: string) => items.find((i) => i.under.some((u) => under(path, u)));

/** The app bar's destinations (Q1, Q2): Setup for those who manage, Worlds for GMs; Home for everyone. */
export function destinations(roles: string[], path: string) {
  const gm = roles.includes("gm"), manages = gm || roles.includes("admin");
  return [
    { label: "Home", href: "/", current: path === "/" || under(path, "/tavern") },
    ...(manages ? [{ label: "Setup", href: "/users", current: under(path, "/users") || under(path, "/invite") }] : []),
    // V1 (Loren, 2026-12-22: "top nav before worlds"): Systems, only for a system designer.
    ...(roles.includes("designer") ? [{ label: "Systems", href: "/systems", current: under(path, "/systems") }] : []),
    ...(gm ? [{ label: "Worlds", href: "/worlds", current: under(path, "/worlds") }] : []),
  ];
}
