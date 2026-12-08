/**
 * Which level a page edits (P5b-7d-2b-3; docs/work-areas.md, "The four levels"): a coloured line under the breadcrumb on
 * every World, Campaign and Run page, so the GM always knows where a change will land.
 */
const BAR = {
  world: { cls: "alert-info", text: "You're editing the world. Campaigns get these changes when you publish a version and they update to it." },
  campaign: { cls: "bg-secondary/20 border-secondary/40", text: "You're editing the campaign. Runs get these changes when you publish a version and they update to it." },
  run: { cls: "alert-success", text: "You're in the run. Changes here stay in this run." },
} as const;

export default function ScopeBar({ level }: { level: keyof typeof BAR }) {
  const b = BAR[level];
  return <div role="note" data-scope={level} className={`alert alert-soft ${b.cls} py-1.5 text-sm in-data-focus:hidden`}>{b.text}</div>;
}
