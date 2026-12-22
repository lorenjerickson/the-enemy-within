import type { WorldHome } from "@wanderlust/contracts";
import { SPINE, spineGuide, worldGuide, type BuildAWorldStep, type GuideStep, type SpineStep, type WorldFacts } from "@wanderlust/domain";
import type { GuideStepView } from "@wanderlust/ui";

/** W1: the guides' words (docs/quick-start-guides.md, the spine; Figma page 1's right drawer). */
export const SPINE_TITLE = "From nothing to your first session";
export const BUILD_A_WORLD_TITLE = "Build a world";

/** V1: the designer's guide, "Make a system of my own" (docs/quick-start-guides.md), in "system" words (Loren). */
export const MAKE_A_SYSTEM_TITLE = "Make a system of my own";
const SYSTEM_STEPS = ["Start from nothing, or from a system I know", "What my system is made of, starting with the character", "How characters advance", "Write a rule", "Prove it with an example"];
/**
 * Step 1 is done once the system exists. V2: Write a rule is done once one is saved, and Prove it once a rule has
 * examples that all pass. How characters advance stays to do (V5). The guide doesn't force the order.
 */
export const systemSteps = (made: boolean, rules: { examples: number; passing: number }[] = []): GuideStepView[] => {
  const wrote = rules.length > 0, proved = rules.some((r) => r.examples > 0 && r.passing === r.examples);
  const status = ["done", made ? (wrote ? "done" : "current") : "todo", "todo", wrote ? "done" : "todo", proved ? "done" : wrote ? "current" : "todo"] as const;
  return SYSTEM_STEPS.map((label, i) => ({ key: String(i), label, status: i === 0 && !made ? "current" : status[i]! }));
};

const SPINE_WORDS: Record<SpineStep, string> = {
  table: "The table is on the platform", system: "A system to play", world: "Build the world",
  campaign: "Build the campaign", seat: "Seat the table", sessionZero: "Session zero",
};
const WORLD_WORDS: Record<BuildAWorldStep, string> = {
  system: "Name it, on a system", location: "A location and its map", illumination: "Add illumination",
  inhabitants: "Who and what lives there", items: "Its items (optional)", lore: "Its history, lore and secrets (optional)",
  characterCreation: "How characters are made here",
};

const view = <K extends string>(steps: GuideStep<K>[], words: Record<K, string>): GuideStepView[] =>
  steps.map((s) => ({ key: s.key, label: words[s.key], status: s.status }));

export const spineSteps = (world: WorldFacts | null) => view(spineGuide(world), SPINE_WORDS);
export const worldSteps = (world: WorldFacts) => view(worldGuide(world), WORLD_WORDS);
/** "Part of … · step 2 of 6", as Figma words it: the spine's steps are numbered from 0 (the table is on the platform). */
export const worldPart = `Part of "${SPINE_TITLE}" · step ${SPINE.indexOf("world")} of ${SPINE.length}`;

/** World home's first missing thing: what it says, and its one action. */
/** One token's space, in feet, as a map's scale is measured (Loren, 2026-12-21: "the space a token should take up (5 ft)"). */
export const TOKEN_FEET = 5;

export function missingWords(m: WorldHome["missing"][number], w: string, unmapped: WorldHome["unmapped"] = null, unlit: WorldHome["unlit"] = null): { title: string; line: string; action: string; href: string } {
  const atlas = `/worlds/${w}/maps`;
  switch (m) {
    case "location": return { title: "No locations yet", line: "A first campaign needs a location the party can see.", action: "Add a location", href: `${atlas}/new` };
    case "map": if (unmapped?.level) return { title: `${unmapped.name}'s map has no scale yet`, line: "Its scale is one token's space on it; then everything on it can be measured.", action: "Set the scale", href: `${atlas}/levels/${unmapped.level}/scale` };
      return { title: unmapped ? `${unmapped.name} has no map yet` : "No location has a map yet", line: "A first campaign needs a location the party can see.", action: "Add the map", href: unmapped ? `${atlas}/${unmapped.id}` : atlas };
    case "lighting": return { title: unlit ? `${unlit.name} has no lighting yet` : "No map has lighting yet", line: "So every token sees all of it.", action: "Add illumination", href: unlit ? `${atlas}/levels/${unlit.level}/edit` : atlas };
    case "inhabitants": return { title: "No one lives here yet", line: "Add the characters and creatures the party will meet.", action: "Add a character or creature", href: `/worlds/${w}/creatures/new` };
    case "characterCreation": return { title: "Character creation isn't set up", line: "Say how characters are made in this world.", action: "Set up character creation", href: `/worlds/${w}/professions/new` };
  }
}
