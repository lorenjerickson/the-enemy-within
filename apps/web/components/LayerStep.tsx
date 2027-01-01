import type { ReactNode } from "react";
import { Icon } from "@wanderlust/ui";

/** One step into a layer, with the way back to all of it. */
export function Step({ title, from, back, action, children }: { title: string; /** What it's one step into. */ from: string; back: () => void; action?: ReactNode; children: ReactNode }) {
  return <>
    <div className="flex flex-col items-start gap-1.5 border-b border-line-subtle px-4 pb-3.5 pt-4">
      <button type="button" onClick={back} className="flex max-w-full cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-small text-fg-secondary hover:text-fg"><Icon name="back" className="size-3.5 shrink-0" /><span className="truncate">{from}</span></button>
      <div className="flex w-full items-baseline justify-between gap-3"><h2 className="m-0 min-w-0 truncate text-heading text-fg">{title}</h2>{action}</div>
    </div>
    <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-auto px-4 pb-4 pt-3.5">{children}</div>
  </>;
}
