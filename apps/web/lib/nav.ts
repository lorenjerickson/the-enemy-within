import type { IconName } from "@wanderlust/ui";

// The shell's navigation (U0, U2): each level's items in U0's order, on today's routes. An item is current when the
// path is under any of its routes; an item with tabs shows them in the page header.

export type Tab = { label: string; href: string };
export type Item = { key: string; label: string; icon: IconName; href: string; under: string[]; tabs?: Tab[]; /** The one page it is itself. */ exact?: string };

const item = (key: string, label: string, icon: IconName, base: string, paths: string[], tabs?: [string, string][]): Item => ({
  key, label, icon, href: `${base}/${paths[0]}`, under: paths.map((p) => `${base}/${p}`),
  ...(tabs ? { tabs: tabs.map(([l, p]) => ({ label: l, href: `${base}/${p}` })) } : {}),
});

/** Where an area starts, and what it has that's in none of its lists. */
const home = (label: string, icon: IconName, base: string): Item => ({ key: "home", label, icon, href: base, under: ["fields", "own", "things"].map((p) => `${base}/${p}`), exact: base });

type Held = { key: string; label: string };
/** The world's locations, when its system's World has one. */
const places = (base: string, has: boolean): Item[] => (has ? [item("locations", "Locations", "map", base, ["locations"])] : []);
/** A world's navigation: the world itself, its locations, each list its system's World has, its media and its campaigns. */
export function worldNav(w: string, holds: Held[] = [], located = false): Item[] {
  const b = `/worlds/${w}`;
  return [home("World", "globe", b), ...places(b, located), ...holds.map((l) => item(`holds-${l.key}`, l.label, "list", b, [`holds/${l.key}`])), item("media", "Media", "image", b, ["media"]), item("campaigns", "Campaigns", "book", b, ["campaigns"])];
}

/** A campaign's navigation: the campaign itself, its locations, each list its system's Campaign has, then World's, for its copy of the world. */
export function campaignNav(w: string, c: string, holds: Held[] = [], located = false): Item[] {
  const b = `/worlds/${w}/campaigns/${c}`;
  return [home("Campaign", "book", b), ...places(b, located), ...holds.map((l) => item(`holds-${l.key}`, l.label, "list", b, [`holds/${l.key}`]))];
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
export const currentItem = (items: Item[], path: string) => items.find((i) => i.exact === path || i.under.some((u) => under(path, u)));

/** The app bar's destinations (Q1, Q2): Setup for those who manage, Worlds for GMs; Home for everyone. */
export function destinations(roles: string[], path: string) {
  const gm = roles.includes("gm"), manages = gm || roles.includes("admin");
  return [
    { label: "Home", href: "/", current: path === "/" },
    ...(manages ? [{ label: "Setup", href: "/users", current: under(path, "/users") || under(path, "/invite") }] : []),
    // V1 (Loren, 2026-12-22: "top nav before worlds"): Systems, only for a system designer.
    ...(roles.includes("designer") ? [{ label: "Systems", href: "/systems", current: under(path, "/systems") }] : []),
    ...(gm ? [{ label: "Worlds", href: "/worlds", current: under(path, "/worlds") }] : []),
  ];
}
