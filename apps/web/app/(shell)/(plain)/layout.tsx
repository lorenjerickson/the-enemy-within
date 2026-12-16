import type { ReactNode } from "react";

/** Pages with no secondary navigation (Home, the Tavern, the worlds): one scrolling column. */
export default function PlainLayout({ children }: { children: ReactNode }) {
  return <div className="min-w-0 flex-1 overflow-y-auto">{children}</div>;
}
