// The Figma file's colour variables ("Ember & Brass", Setup page, Foundations board; docs/visual-design.md), by their
// Figma names. theme.css carries each as a --wl-* CSS variable (the Figma name with "/" as "-") and its tests check
// that every value here is there.
export const COLORS = {
  "bg/canvas": "#0f1217",
  "surface/1": "#161b22",
  "surface/2": "#1d232c",
  "surface/3": "#262e39",
  "border/subtle": "#232a34",
  "border/default": "#323b48",
  "text/primary": "#ede7db",
  "text/secondary": "#a7afba",
  "text/muted": "#6e7784",
  "map/ground": "#1b2129",
  "map/grid": "#252d37",
  "brand/amber": "#e9a23b",
  "brand/amber-hover": "#f4b85a",
  "brand/on-amber": "#1b1307",
  "brand/amber-tint": "#33281a",
  "accent/teal": "#3db5a0",
  "accent/teal-tint": "#16312e",
  "status/danger": "#e2604e",
  "status/danger-tint": "#3a1f1c",
  "status/success": "#6bbf73",
  "status/success-tint": "#1b3020",
  scrim: "#05070a",
} as const;

export type ColorToken = keyof typeof COLORS;

/** A Figma colour's CSS variable: "brand/amber" is --wl-brand-amber. */
export const cssVar = (token: ColorToken) => `--wl-${token.replace("/", "-")}`;

/** The type ramp (Figma text styles): size / line height in px and weight, desktop; `mobile` below 768 px. */
export const TYPE = {
  display: { size: 22, line: 28, weight: 600 },
  title: { size: 16, line: 22, weight: 600, mobile: { size: 16, line: 20 } },
  heading: { size: 13, line: 18, weight: 600 },
  body: { size: 13, line: 19, weight: 400, mobile: { size: 15, line: 21 } },
  "body-strong": { size: 13, line: 19, weight: 500, mobile: { size: 15, line: 21 } },
  small: { size: 12, line: 16, weight: 400 },
  label: { size: 12, line: 16, weight: 600, mobile: { size: 14, line: 18 } },
  caption: { size: 10, line: 14, weight: 600 },
  numeric: { size: 20, line: 24, weight: 600 },
} as const;

export type TypeStyle = keyof typeof TYPE;

/** The one mobile breakpoint (Tailwind's md): desktop sizes at and above it, Figma's mobile sizes below. */
export const MOBILE_BELOW_PX = 768;
