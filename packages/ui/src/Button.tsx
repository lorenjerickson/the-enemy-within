import type { ButtonHTMLAttributes } from "react";
import { cx } from "./cx.ts";
import { Icon, type IconName } from "./Icon.tsx";

/**
 * A button's kinds (Figma: Components / Button). `primary` is amber, the one thing to do next on a screen; `secondary`
 * the other actions; `ghost` the quiet ones (Cancel); `danger` what removes or blocks.
 */
export type ButtonKind = "primary" | "secondary" | "ghost" | "danger";
export const BUTTON_KINDS: ButtonKind[] = ["primary", "secondary", "ghost", "danger"];

const KIND: Record<ButtonKind, string> = {
  primary: "bg-amber text-on-amber hover:bg-amber-hover",
  secondary: "bg-surface-3 text-fg hover:bg-line",
  ghost: "bg-transparent border-line text-fg hover:bg-surface-2",
  danger: "bg-danger-tint text-danger hover:bg-danger hover:text-canvas",
};

// Sizes follow the screen (Loren, U1 QB): 44 px tall below the mobile breakpoint, 32 px from it up; no size prop.
const BASE =
  "inline-flex items-center justify-center gap-1.5 h-11 px-[18px] md:h-8 md:px-3.5 rounded-[6px] border border-transparent " +
  "font-sans text-label whitespace-nowrap no-underline cursor-pointer select-none transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber " +
  "disabled:opacity-50 disabled:cursor-default disabled:pointer-events-none";

/** A button's classes, for a link that should look like one (a Next.js Link to the next step). */
export const buttonClasses = (kind: ButtonKind = "secondary", className?: string) => cx(BASE, KIND[kind], className);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { kind?: ButtonKind; icon?: IconName };

/** A button, of one kind, with an optional leading icon. A plain button unless `type` says submit. */
export function Button({ kind = "secondary", icon, className, type = "button", children, ...rest }: ButtonProps) {
  return (
    <button type={type} data-kind={kind} className={buttonClasses(kind, className)} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & { icon: IconName; label: string };

/** A button that is only an icon: `label` names it for screen readers and as its tooltip. 44 px on mobile, 32 px up. */
export function IconButton({ icon, label, className, type = "button", ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cx(
        "inline-flex items-center justify-center size-11 md:size-8 p-0 rounded-[6px] border-0 bg-transparent text-fg-secondary",
        "cursor-pointer transition-colors hover:bg-surface-2 hover:text-fg",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber",
        "disabled:opacity-50 disabled:cursor-default disabled:pointer-events-none",
        className,
      )}
      {...rest}
    >
      <Icon name={icon} className="size-5 md:size-4" />
    </button>
  );
}
