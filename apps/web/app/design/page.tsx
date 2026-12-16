import Link from "next/link";
import type { ReactNode } from "react";
import {
  BUTTON_KINDS, Button, CHIP_TONES, COLORS, Chip, DetailList, DetailRow, Field, ICON_NAMES, Icon, IconButton, Input,
  ListRow, SectionLabel, Select, TYPE, Table, Tabs, Textarea, buttonClasses, cssVar, type ColorToken, type TypeStyle,
} from "@wanderlust/ui";
import { api, must } from "../../lib/api";

export const metadata = { title: "Design · Wanderlust" };

// The Figma file and the nodes this page mirrors (U1).
const FIGMA = "https://www.figma.com/design/S7tO3QWu6FD5D4P9xSq38f/Wanderlust?node-id=";
const NODE = { foundations: "2864-441", button: "2864-1040", chip: "2864-1054", effects: "2886-17627" } as const;
const TOKEN_NAMES: Record<string, string> = {
  "bg/canvas": "bg-canvas", "surface/1": "surface-1", "surface/2": "surface-2", "surface/3": "surface-3", "border/subtle": "line-subtle",
  "border/default": "line", "text/primary": "fg", "text/secondary": "fg-secondary", "text/muted": "fg-muted", "map/ground": "map-ground",
  "map/grid": "map-grid", "brand/amber": "amber", "brand/amber-hover": "amber-hover", "brand/on-amber": "on-amber", "brand/amber-tint": "amber-tint",
  "accent/teal": "teal", "accent/teal-tint": "teal-tint", "status/danger": "danger", "status/danger-tint": "danger-tint",
  "status/success": "success", "status/success-tint": "success-tint", scrim: "scrim",
};
const TYPE_CLASS: Record<TypeStyle, string> = {
  display: "text-display", title: "text-title", heading: "text-heading", body: "text-body", "body-strong": "text-body-strong",
  small: "text-small", label: "text-label", caption: "text-caption", numeric: "text-numeric",
};

function Section({ title, node, children }: { title: string; node: keyof typeof NODE; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-line-subtle pt-6">
      <div className="flex items-baseline gap-3">
        <h2 className="m-0 text-title">{title}</h2>
        <a href={FIGMA + NODE[node]} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-small text-teal no-underline hover:underline">
          Figma {NODE[node]} <Icon name="link" className="size-3" />
        </a>
      </div>
      {children}
    </section>
  );
}

const Note = ({ children }: { children: ReactNode }) => <p className="m-0 text-small text-fg-muted">{children}</p>;
const Row = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap items-center gap-3">{children}</div>;

/**
 * The design reference (U1): every token, type style and primitive of packages/ui in each kind and state, each beside
 * its Figma node. Signed-in, linked from nowhere, and removed once the screens use the primitives (Loren, U1 QA).
 */
export default async function Design() {
  await must(await (await api()).me());
  return (
    <div data-theme="ember-brass" className="min-h-screen bg-canvas text-body text-fg">
      <div className="mx-auto flex max-w-[72rem] flex-col gap-8 px-7 pt-5 pb-16">
        <header className="flex flex-col gap-1">
          <h1 className="m-0 text-display">Design reference</h1>
          <Note>
            Wanderlust&apos;s foundations and primitives (packages/ui), each beside its Figma node. Below 768 px wide the
            buttons grow to 44 px and Title, Body and Label take Figma&apos;s mobile sizes. Hover the controls to see their
            hover states.
          </Note>
        </header>

        <Section title="Colour" node="foundations">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">
            {(Object.entries(COLORS) as [ColorToken, string][]).map(([token, hex]) => (
              <div key={token} className="flex items-center gap-3 rounded-[6px] bg-surface-1 p-2">
                <span className="size-9 shrink-0 rounded-[4px] border border-line" style={{ background: `var(${cssVar(token)})` }} />
                <span className="flex min-w-0 flex-col">
                  <span className="text-label">{token}</span>
                  <span className="text-small text-fg-secondary">{hex}</span>
                  <span className="truncate text-caption font-normal text-fg-muted">{TOKEN_NAMES[token]}</span>
                </span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Type" node="foundations">
          <div className="flex flex-col">
            {(Object.entries(TYPE) as [TypeStyle, (typeof TYPE)[TypeStyle]][]).map(([name, t]) => (
              <div key={name} className="flex items-baseline gap-6 border-b border-line-subtle py-2.5">
                <span className="w-[170px] shrink-0 text-small text-fg-muted">
                  {TYPE_CLASS[name]} · {t.size}/{t.line} {t.weight}{"mobile" in t ? ` · mobile ${t.mobile.size}/${t.mobile.line}` : ""}
                </span>
                <span className={TYPE_CLASS[name]}>{name === "numeric" ? "1,284 gp" : "The ember lantern burns till dawn"}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section title={`Icons (${ICON_NAMES.length})`} node="foundations">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1">
            {ICON_NAMES.map((n) => (
              <div key={n} className="flex items-center gap-2 rounded-[6px] px-2 py-1.5 text-fg-secondary hover:bg-surface-1 hover:text-fg">
                <Icon name={n} />
                <span className="truncate text-small">{n}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Button" node="button">
          {BUTTON_KINDS.map((kind) => (
            <Row key={kind}>
              <span className="w-24 text-small text-fg-muted">{kind}</span>
              <Button kind={kind}>{kind === "ghost" ? "Cancel" : kind === "danger" ? "Remove" : "Save"}</Button>
              <Button kind={kind} icon={kind === "danger" ? "trash" : "plus"}>{kind === "danger" ? "Remove" : "Add item"}</Button>
              <Button kind={kind} disabled>Disabled</Button>
            </Row>
          ))}
          <Row>
            <span className="w-24 text-small text-fg-muted">link</span>
            <Link href="/design" className={buttonClasses("primary")}>Next step</Link>
          </Row>
          <Row>
            <span className="w-24 text-small text-fg-muted">icon button</span>
            <IconButton icon="edit" label="Edit" />
            <IconButton icon="copy" label="Copy" />
            <IconButton icon="trash" label="Remove" />
            <IconButton icon="more" label="More" />
            <IconButton icon="x" label="Close" disabled />
          </Row>
        </Section>

        <Section title="Chip" node="chip">
          <Row>
            {CHIP_TONES.map((tone) => <Chip key={tone} tone={tone}>{tone}</Chip>)}
            <Chip tone="teal"><Icon name="eye" className="size-3" />Seen</Chip>
          </Row>
        </Section>

        <Section title="Form" node="effects">
          <Note>The amber focus ring, the red ring of an invalid control and the hint and error styles are proposed, not in Figma.</Note>
          <div className="grid max-w-[44rem] grid-cols-1 gap-4 md:grid-cols-2">
            <Field id="d-name" label="Name"><Input defaultValue="Ember sword" /></Field>
            <Field id="d-req" label="Name" required><Input placeholder="What players call it" /></Field>
            <Field id="d-hint" label="Weight" hint="In pounds."><Input defaultValue="3" /></Field>
            <Field id="d-err" label="Duration" required error="Must be a number of rounds."><Input defaultValue="three" /></Field>
            <Field id="d-search" label="Search"><Input icon="search" placeholder="Search effects" /></Field>
            <Field id="d-select" label="Kind">
              <Select defaultValue="Ongoing"><option>Instant</option><option>Ongoing</option><option>Until rest</option></Select>
            </Field>
            <Field id="d-text" label="Description" hint="Players see this when they inspect it.">
              <Textarea defaultValue="A searing heat spreads from the wound." />
            </Field>
            <Field id="d-off" label="Disabled"><Input defaultValue="Locked by the version" disabled /></Field>
          </div>
        </Section>

        <Section title="Tabs" node="effects">
          <Tabs
            label="Example tabs"
            link={Link}
            tabs={[{ label: "Catalog", href: "/design", count: 12, active: true }, { label: "Professions", href: "/design#professions", count: 4 }, { label: "Backgrounds", href: "/design#backgrounds" }]}
          />
        </Section>

        <Section title="List row" node="effects">
          <div className="max-w-[24rem] border-t border-line-subtle bg-canvas">
            <ListRow link={Link} href="/design" glyph="zap" title="Burning" subtitle="Ongoing · 1d6 fire each round" />
            <ListRow link={Link} href="/design" glyph="sparkles" title="Blessed" subtitle="Until rest · +1 to hit" selected />
            <ListRow link={Link} href="/design" glyph="flask" title="Poisoned" subtitle="Ongoing · disadvantage" chip={<Chip tone="amber">Draft</Chip>} />
            <ListRow link={Link} href="/design" glyph="alert" title="Pit trap" subtitle="Hazard · 2d6 falling" danger />
            <ListRow glyph="lock" title="A row that doesn't link" subtitle="No chevron" />
          </div>
        </Section>

        <Section title="Section label, detail rows, table" node="effects">
          <div className="flex max-w-[40rem] flex-col gap-5">
            <SectionLabel action={<Link href="/design">Add effect</Link>}>Effects</SectionLabel>
            <SectionLabel>Without an action</SectionLabel>
            <DetailList>
              <DetailRow label="Duration">3 rounds</DetailRow>
              <DetailRow label="Applies to">The wearer</DetailRow>
              <DetailRow label="Version">Plays version 3 · <Chip tone="teal">Published</Chip></DetailRow>
            </DetailList>
            <Table
              caption="Modifiers"
              head={["Modifier", "Amount", "When"]}
              rows={[
                { key: "1", cells: ["Strength", "+2", "While worn"] },
                { key: "2", cells: ["Fire damage", "1d6", "Each round"] },
                { key: "3", cells: ["Speed", "−10 ft", "Until rest"] },
              ]}
            />
          </div>
        </Section>
      </div>
    </div>
  );
}
