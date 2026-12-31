import { onPicture } from "@wanderlust/engine/system/area";
import type { Mark } from "../components/LevelPicture";

/**
 * A level's scale, from a token on its picture (Loren, 2026-12-30: "the whole point is to scale the map to a standard token
 * size"): the GM makes it look right next to a door, and how far across the picture is follows from how much of it a token takes up.
 */
/** The most and the least of the picture's width a token can be. */
const MOST = 0.5, LEAST = 1 / 400;
/** How many tokens across a picture is before anyone has said. */
export const AT_FIRST = 20;
const tenth = (n: number) => Math.round(n * 10) / 10;
export const shareOf = (across: number, space: number) => space / across;
/** How far across the picture is when a token is this share of it. */
export const acrossAt = (share: number, space: number): number => tenth(space / Math.min(Math.max(share, LEAST), MOST));
/** Where the slider is for a scale, 0 to 100, and the other way about: each step is as much bigger as the last. */
export const slideOf = (across: number, space: number): number => { const s = Math.min(Math.max(shareOf(across, space), LEAST), MOST); return Math.round((Math.log(s / LEAST) / Math.log(MOST / LEAST)) * 1000) / 10; };
export const slidTo = (at: number, space: number): number => acrossAt(LEAST * (MOST / LEAST) ** (at / 100), space);
/** What's on the level and isn't changed in the editor, where it is on the picture once that's this many times as far across. */
export const broughtAlong = (m: Mark, times: number): Mark => (times === 1 ? m : { ...m, at: onPicture(m.at, times, true) as Mark["at"], ...(m.area ? { area: onPicture(m.area, times, !m.light) as Mark["area"] } : {}) });
/** The world's pictures by name, those that match what is asked for. */
export const picturesIn = <T extends { kind: string; name: string }>(media: T[], asked: string): T[] => media.filter((m) => m.kind === "image" && m.name.toLowerCase().includes(asked.trim().toLowerCase())).sort((a, b) => a.name.localeCompare(b.name));
