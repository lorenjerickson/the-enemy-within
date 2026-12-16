import type { ComponentType, ReactNode } from "react";

/** What renders a primitive's links: a plain <a> by default; the web app passes Next.js's Link. */
export type LinkComponent = ComponentType<{ href: string; className?: string; "aria-current"?: "page" | "true"; children?: ReactNode }> | "a";
