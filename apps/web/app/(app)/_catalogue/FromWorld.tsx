import Link from "next/link";
import type { ReactNode } from "react";

/**
 * In the Campaign area the world's entries are shown but not edited there (P5b-6a; docs/work-areas.md): a campaign only
 * adds to its world. `fromWorld` tells which those are: in a campaign, the ones the world alone has too.
 */
export const fromWorld = (scope: { campaignId?: number }, worldIds: number[], id: number): boolean =>
  scope.campaignId !== undefined && worldIds.includes(id);

/** A world entry in a campaign: its form disabled and its buttons gone; with `href`, the line saying so, after it. */
export function ReadOnly({ when, href, children }: { when: boolean; href?: string; children: ReactNode }) {
  if (!when) return <>{children}</>;
  return (
    <>
      <fieldset disabled className="contents [&_button]:hidden">{children}</fieldset>
      {href && (
        <p className="max-w-2xl text-sm">
          From the world: read-only here. <Link href={href} className="link">Edit in the world</Link>
        </p>
      )}
    </>
  );
}
