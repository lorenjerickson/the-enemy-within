import Link from "next/link";
import type { ReactNode } from "react";

/**
 * In the Campaign area the world's entries are shown but not edited there (P5b-6a; docs/work-areas.md): a campaign only
 * adds to its world. `fromWorld` tells which those are: in a campaign, the ones the world alone has too.
 */
/** The world's entries as a campaign has them (at its pin), without its own: what `fromWorld` checks against. */
export const worldPart = <S extends { worldId: number; campaignId?: number }>(scope: S): S => ({ ...scope, worldOnly: true });

export const fromWorld = (scope: { campaignId?: number }, worldIds: number[], id: number): boolean =>
  scope.campaignId !== undefined && worldIds.includes(id);

/** A world entry in a campaign: its form disabled and every control gone (buttons, button-like labels such as Upload,
 * openers); storage refuses the change too (lib/db/campaignRows.ts). `hideForms`: a section's
 * add and remove forms go too (what's left is what it has). The page says why at its top (FromWorldNotice). */
export function ReadOnly({ when, hideForms = false, children }: { when: boolean; hideForms?: boolean; children: ReactNode }) {
  if (!when) return <>{children}</>;
  return (
    <>
      <fieldset disabled className={`contents [&_button]:hidden [&_.btn]:hidden [&_summary]:hidden ${hideForms ? "[&_form]:hidden" : ""}`}>{children}</fieldset>
    </>
  );
}

/** At the top of a world entry's page in a campaign (Loren, 2026-12-05: prominent, first thing on the page). */
export function FromWorldNotice({ href }: { href: string }) {
  return (
    <div role="status" className="alert alert-info max-w-2xl">
      <span>From the world: read-only here. <Link href={href} className="link font-semibold">Edit in the world</Link></span>
    </div>
  );
}
