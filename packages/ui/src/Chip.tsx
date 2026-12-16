import type { HTMLAttributes } from "react";
import { cx } from "./cx.ts";

/** A chip's tones, Figma's six (Components / Chip): amber for what's next, teal for state, danger, success, muted. */
export type ChipTone = "neutral" | "amber" | "teal" | "danger" | "success" | "muted";
export const CHIP_TONES: ChipTone[] = ["neutral", "amber", "teal", "danger", "success", "muted"];

const TONE: Record<ChipTone, string> = {
  neutral: "bg-surface-3 text-fg-secondary",
  amber: "bg-amber-tint text-amber",
  teal: "bg-teal-tint text-teal",
  danger: "bg-danger-tint text-danger",
  success: "bg-success-tint text-success",
  muted: "bg-surface-2 text-fg-muted",
};

/** A short status or kind label (20 px, SemiBold 11/16). */
export function Chip({ tone = "neutral", className, ...rest }: HTMLAttributes<HTMLSpanElement> & { tone?: ChipTone }) {
  return (
    <span
      data-tone={tone}
      className={cx("inline-flex items-center gap-1 h-5 px-[7px] rounded-[4px] text-[11px] leading-4 font-semibold whitespace-nowrap", TONE[tone], className)}
      {...rest}
    />
  );
}
