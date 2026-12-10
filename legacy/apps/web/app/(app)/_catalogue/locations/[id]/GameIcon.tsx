"use client";

import * as Gi from "react-icons/gi";
import type { ComponentType } from "react";

/**
 * Icon library for control buttons: react-icons' Game Icons set (~4,000 icons). Typed by the props passed here, not
 * react-icons' own: those need React's types visible from react-icons' install folder, which depends on how pnpm laid
 * out node_modules (an install on 2026-12-02 didn't, and the build's type check failed there).
 */
type Glyph = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
const ICONS = Gi as unknown as Record<string, Glyph>;
export const ICON_NAMES = Object.keys(ICONS).filter((k) => k.startsWith("Gi")).sort();

/** "GiOpenTreasureChest" → "open treasure chest" (for search). */
export const iconWords = (name: string) => name.slice(2).replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();

export default function GameIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? ICONS.GiClick;
  return <Icon className={className} aria-hidden />;
}
