import { ICONS, type IconName } from "./icon-data.ts";
import { cx } from "./cx.ts";

export { ICONS, type IconName };
export const ICON_NAMES = Object.keys(ICONS) as IconName[];

/**
 * One of the Figma icons (16 px, drawn in currentColor, so it takes its colour from the text around it). Decorative
 * unless given a `label`, which names it for screen readers. Its size is 16 px unless `className` sets another size-* (then that one alone).
 */
export function Icon({ name, label, className }: { name: IconName; label?: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cx("inline-block shrink-0 align-middle", !/(^|\s)size-/.test(className ?? "") && "size-4", className)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      data-icon={name}
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  );
}
