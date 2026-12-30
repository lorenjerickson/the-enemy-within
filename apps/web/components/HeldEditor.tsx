"use client";
import { byName } from "@wanderlust/contracts";
import { useEffect, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { CreateHeld, HeldBlank, HeldList, HeldThing, MediaAsset, ScopeRef } from "@wanderlust/contracts";
import { Button, Field, Input, Section, Select } from "@wanderlust/ui";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import { homeOf } from "../lib/held-at";
import { addHeld, removeHeld, saveHeld, saveOwn } from "../app/holds-actions";
import { savedAs, typedFrom, valuesFrom, type Choice, type Typed, type TypedAsk } from "../lib/held";
import { useConfirm } from "./Confirm";
import { ConditionField, type Asking } from "./ConditionField";
import type { Board } from "../lib/level-board";
import { isShape, sizesOf } from "@wanderlust/engine/system/area";
import { SHAPE_NAMES } from "../lib/level-areas";
import { LevelBoard } from "./LevelBoard";
import { MediaField } from "./MediaField";
import { useTokenSpace } from "./SystemLists";

/** The world's media, and how something new joins it. */
export type Media = { worldId: string; assets: MediaAsset[]; added: (a: MediaAsset) => void };
const LIGHT_HINTS: Record<NonNullable<HeldBlank["light"]>, string | undefined> = { fades: "From 0, an even glow, to 24, a bright middle. 8 when it’s left open.", color: undefined, on: "No puts it out. It’s on when it’s left open.", without: "With no lights on, from 0, dark, to 1, fully lit. 1 when it’s left open." };
const EFFECT_HINTS: Partial<Record<NonNullable<HeldBlank["effect"]>, string>> = { rate: "How many times a second it changes, 0 to 20.", amount: "How much it changes, 0 to 1.", takes: "How many seconds each change takes.", steady: "Yes for a steady beat. Otherwise it’s at random." };
const shown = (v: string) => nice(asWords(v));

/** One value of a field, by its type; the empty one is nothing. */
export function Control({ b, picks, media, value, set, ...rest }: { b: HeldBlank; picks: Choice[]; media: Media; value: string; set: (v: string) => void; id?: string; "aria-label"?: string }) {
  if (b.type === "media") return <MediaField {...media} label={rest["aria-label"] ?? b.label} value={value} set={set} />;
  if (b.type === "yes-no" || b.type === "choice" || b.type === "pick") return (
    <Select {...rest} value={value} onChange={(e) => set(e.target.value)}>
      <option value="">—</option>
      {b.type === "yes-no" ? <><option value="yes">Yes</option><option value="no">No</option></> : b.type === "pick" ? picks.map((p) => <option key={p.id} value={p.id}>{p.name}</option>) : b.choices.map((c) => <option key={c} value={c}>{shown(c)}</option>)}
    </Select>
  );
  if (b.type === "color") return (
    <span className="flex items-center gap-2">
      <input type="color" aria-label={`Pick ${rest["aria-label"] ?? b.label}`} className="h-9 w-12 shrink-0 cursor-pointer rounded-[6px] border border-line bg-surface-1 p-1" value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#ffffff"} onChange={(e) => set(e.target.value)} />
      <Input {...rest} type="text" placeholder="Nothing yet, or like #ffd27f" value={value} onChange={(e) => set(e.target.value)} />
    </span>
  );
  return <Input {...rest} type={b.type === "number" ? "number" : "text"} step={b.type === "number" ? "any" : undefined} placeholder={b.type === "dice" ? "Like 2d6 + 1" : undefined} value={value} onChange={(e) => set(e.target.value)} />;
}

/** Going to one of the world's things, and making a new one where it lives. */
type Ways = { /** `b`: the field it's in. A location's level opens as its map. */ open: (id: string, b?: HeldBlank) => void; make: (b: HeldBlank, under: string | null) => void };
const newOne = (b: HeldBlank) => (b.of.length === 1 ? `New ${b.holds}` : "New…");

/** A field, or one key of it, that holds one thing: a new one made there, or one that's there already. */
function One({ id, label, b, under, ways, picks, media, value, set }: { id: string; label: string; b: HeldBlank; under: string | null; ways: Ways; picks: Choice[]; media: Media; value: string; set: (v: string) => void }) {
  const make = <Button type="button" aria-label={`${newOne(b)}, for ${label}`} onClick={() => ways.make(b, under)}>{newOne(b)}</Button>;
  if (!picks.length && !value) return <div className="flex flex-col gap-1.5"><span className="text-label text-fg-secondary">{label}</span><span>{make}</span></div>;
  return (
    <div className="flex items-end gap-2">
      <Field id={id} label={label} className="grow"><Control b={b} picks={picks} media={media} value={value} set={set} /></Field>
      {value ? <Button type="button" aria-label={`Open ${label}`} onClick={() => ways.open(value, b)}>Open</Button> : make}
    </div>
  );
}

/** The level a campaign starts on: one of those its locations have. */
function Starts({ id, b, ways, picks, value, set }: { id: string; b: HeldBlank; ways: Ways; picks: Choice[]; value: string; set: (v: string) => void }) {
  return (
    <div className="flex items-end gap-2">
      <Field id={id} label={b.label} hint={picks.length ? undefined : "There are no levels yet. Add one to a location first."} className="grow"><Select value={value} onChange={(e) => set(e.target.value)}><option value="">—</option>{picks.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
      {value && <Button type="button" aria-label={`Open ${b.label}`} onClick={() => ways.open(value)}>Open</Button>}
    </div>
  );
}
/** The area on that level the party starts in: it's drawn there. */
function StartsIn({ b, level, drawn, open }: { b: HeldBlank; level: Choice | undefined; drawn: boolean; open: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-1.5"><span className="text-label text-fg-secondary">{b.label}</span>
      {level ? <div className="flex flex-wrap items-center gap-3"><p className="m-0 text-body text-fg">{drawn ? `Drawn on ${level.name}.` : "Not drawn yet."}</p><Button type="button" onClick={() => open(level.id)}>{drawn ? "See it" : `Draw it on ${level.name}`}</Button></div> : <p className="m-0 text-small text-fg-muted">Choose the level first, then draw it there.</p>}
    </div>
  );
}

/** A field that holds several: one for each of an enum's values, or a list. */
function Several({ b, ways, picks, media, id, typed, set }: { b: HeldBlank; ways: Ways; picks: Choice[]; media: Media; id: string; typed: string[] | Record<string, string>; set: (v: string[] | Record<string, string>) => void }) {
  const there = picks.filter((p) => !p.own);
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
      <legend className="mb-1.5 p-0 text-label text-fg-secondary">{b.label}</legend>
      {b.keys ? (
        <div className={b.type === "media" ? "flex flex-col gap-4" : "grid gap-3 md:grid-cols-3"}>
          {b.keys.map((k) => b.type === "media" ? <div key={k} className="flex flex-col gap-1.5"><span className="text-label text-fg-secondary">{shown(k)}</span><Control aria-label={`${b.label}, ${shown(k)}`} b={b} picks={picks} media={media} value={(typed as Record<string, string>)[k] ?? ""} set={(v) => set({ ...(typed as Record<string, string>), [k]: v })} /></div> : b.type === "pick" ? <One key={k} id={`${id}-${k}`} label={shown(k)} b={b} under={k} ways={ways} picks={picks} media={media} value={(typed as Record<string, string>)[k] ?? ""} set={(v) => set({ ...(typed as Record<string, string>), [k]: v })} /> : <Field key={k} id={`${id}-${k}`} label={shown(k)}><Control b={b} picks={picks} media={media} value={(typed as Record<string, string>)[k] ?? ""} set={(v) => set({ ...(typed as Record<string, string>), [k]: v })} /></Field>)}
        </div>
      ) : (
        <>
          {(typed as string[]).map((v, i) => (
            <div key={i} className="flex items-center gap-2">
              <Control aria-label={`${b.label} ${i + 1}`} b={b} picks={picks} media={media} value={v} set={(x) => set((typed as string[]).map((y, n) => (n === i ? x : y)))} />
              {b.type === "pick" && v && <Button type="button" kind="ghost" aria-label={`Open ${b.label} ${i + 1}`} onClick={() => ways.open(v, b)}>Open</Button>}
              <Button type="button" kind="ghost" aria-label={`${picks.find((p) => p.id === v)?.own ? "Remove" : "Take out"} ${b.label} ${i + 1}`} onClick={() => set((typed as string[]).filter((_, n) => n !== i))}>{picks.find((p) => p.id === v)?.own ? "Remove" : "Take out"}</Button>
            </div>
          ))}
          <span className="flex gap-2">{b.type === "pick" && <Button type="button" onClick={() => ways.make(b, null)}>{newOne(b)}</Button>}{(b.type !== "pick" || there.length > 0) && <Button type="button" onClick={() => set([...(typed as string[]), ""])}>{b.type === "pick" ? (there.every((p) => p.copy) ? "Add a copy" : "Add one that’s there") : `Add to ${b.label}`}</Button>}</span>
        </>
      )}
    </fieldset>
  );
}

/** What something takes up: its shape, that shape's sizes, where it is and which way it faces. */
function Reach({ id, b, unit, typed, set }: { id: string; b: HeldBlank; unit: string; typed: Record<string, string>; set: (v: Record<string, string>) => void }) {
  const shape = typed.shape, number = (k: string, words: string) => <label key={k} className="flex min-w-0 items-center gap-1.5 text-small text-fg-muted"><Input type="number" step="any" min={k === "x" || k === "y" || k === "facing" ? undefined : 0} aria-label={`${b.label}, ${words}`} value={typed[k] ?? ""} onChange={(e) => set({ ...typed, [k]: e.target.value })} /><span className="shrink-0">{words}</span></label>;
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
      <legend className="mb-1.5 p-0 text-label text-fg-secondary">{b.label}</legend>
      <Select id={id} aria-label={`${b.label}, shape`} value={shape ?? ""} onChange={(e) => set({ ...typed, shape: e.target.value })}><option value="">—</option>{SHAPE_NAMES.map(([is, name]) => <option key={is} value={is}>{name}</option>)}</Select>
      {isShape(shape) && <div className="grid grid-cols-2 gap-2">
        {sizesOf(shape).map((k) => number(k, `${unit} ${k}`))}
        {number("x", `${unit} across`)}{number("y", `${unit} down`)}
        {shape !== "circle" && number("facing", "° facing")}
      </div>}
      {isShape(shape) && shape !== "circle" && <p className="m-0 text-small text-fg-muted">0° faces right, 90° down.</p>}
      {isShape(shape) && !typed.x?.trim() !== !typed.y?.trim() ? <p className="m-0 text-small text-fg-muted">Fill in both across and down, or it isn’t anywhere.</p> : null}
    </fieldset>
  );
}

/** A line's points, in the order they're joined up. */
function Points({ b, unit, typed, set }: { b: HeldBlank; unit: string; typed: string[]; set: (v: string[]) => void }) {
  const points = Array.from({ length: typed.length / 2 }, (_, i) => i);
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
      <legend className="mb-1.5 p-0 text-label text-fg-secondary">{b.label}</legend>
      {points.map((i) => <div key={i} className="flex items-center gap-2">
        {(["across", "down"] as const).map((words, k) => <label key={words} className="flex min-w-0 flex-1 items-center gap-1.5 text-small text-fg-muted"><Input type="number" step="any" aria-label={`${b.label}, point ${i + 1}, ${words}`} value={typed[i * 2 + k] ?? ""} onChange={(e) => set(typed.with(i * 2 + k, e.target.value))} /><span className="shrink-0">{unit} {words}</span></label>)}
        <Button type="button" kind="ghost" aria-label={`Remove point ${i + 1} of ${b.label}`} onClick={() => set(typed.toSpliced(i * 2, 2))}>×</Button>
      </div>)}
      <div><Button type="button" onClick={() => set([...typed, "", ""])}>Add a point</Button></div>
      {points.length === 1 && <p className="m-0 text-small text-fg-muted">It takes two points to make a line.</p>}
    </fieldset>
  );
}

/** Where something is: how far across the picture and how far down, or nowhere. */
function Where({ b, unit, typed, set }: { b: HeldBlank; unit: string; typed: Record<string, string>; set: (v: Record<string, string>) => void }) {
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
      <legend className="mb-1.5 p-0 text-label text-fg-secondary">{b.label}</legend>
      <div className="flex items-center gap-2">
        {([["x", "across"], ["y", "down"]] as const).map(([k, words]) => <label key={k} className="flex min-w-0 flex-1 items-center gap-1.5 text-small text-fg-muted"><Input type="number" step="any" aria-label={`${b.label}, ${words}`} value={typed[k] ?? ""} onChange={(e) => set({ ...typed, [k]: e.target.value })} /><span className="shrink-0">{unit} {words}</span></label>)}
      </div>
      {!typed.x?.trim() !== !typed.y?.trim() ? <p className="m-0 text-small text-fg-muted">Fill in both, or it isn’t anywhere.</p> : null}
    </fieldset>
  );
}

/** Why a field that holds something can't be filled in. */
function about(b: HeldBlank): string | null {
  const what = `${b.keys ? "a map to " : b.many ? "a list of " : ""}${b.holds}`;
  if (!b.type) return `Holds ${what}. It isn’t filled in here.`;
  return null;
}

export type Keep = () => Promise<HeldThing | null>;
/** One of the things a world holds, or a new one, or (with no `list`) the world itself: the fields its entity has, each by its type. Everything shown is saved. */
export function HeldEditor({ scope, here, list, into = null, of, initial, picks, media, asking = null, pickedBy, goes = [], leaves = null, board = null, around, campaign = false }: { /** With no `list`, it's the campaign itself and not the world. */ campaign?: boolean; /** The world, or a campaign's copy of it. */ scope: ScopeRef; here: string; /** What's on a level, once it's one. */ board?: Board | null; /** What it's shown in, when it's beside something; `keep` saves it so that it can be left. */ around?: (form: ReactNode, keep: Keep) => ReactNode; list: string | null; /** Where a new one is made, when that's in a field and not in a list. */ into?: Exclude<CreateHeld["in"], string> | null; of: Pick<HeldList["can"][number], "id" | "name" | "blanks">; initial: HeldThing | null; picks: Record<string, Choice[]>; media: MediaAsset[]; /** What a condition can be, when a field holds one. */ asking?: Asking | null; /** What has this one picked. */ pickedBy: string[]; /** What else goes with it. */ goes?: string[]; /** The level it's on, when it's a way to another. */ leaves?: { id: string; name: string } | null }) {
  const router = useRouter(), confirm = useConfirm(), { unit } = useTokenSpace();
  const [loaded, setLoaded] = useState(initial);
  const [typed, setTyped] = useState<Typed>(() => typedFrom(of.blanks, initial?.values ?? {}));
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [assets, setAssets] = useState(media), library = { worldId: scope.worldId, assets, added: (a: MediaAsset) => setAssets((all) => byName([a, ...all])) };
  const [busy, start] = useTransition();
  const dirty = !loaded || JSON.stringify(typed) !== JSON.stringify(typedFrom(of.blanks, loaded.values));
  const set = (key: string) => (v: Typed[string]) => { setNote(null); setTyped((t) => ({ ...t, [key]: v })); };

  // It leaves from the level it's on, whatever was said before.
  const from = leaves && of.blanks.find((b) => b.leads === "from"), filled = () => ({ ...loaded?.values, ...valuesFrom(of.blanks, typed, asking?.asks), ...(from ? { [from.key]: leaves.id } : {}) });

  /** Saves what's here, then goes back to where it's listed, or on to `then`. */
  const save = (then?: (saved: HeldThing, sent: HeldThing["values"]) => string) => start(async () => {
    const values = filled(), r = list === null ? await saveOwn(scope, loaded!, values, campaign) : loaded ? await saveHeld(scope, loaded, values) : await addHeld(scope, { in: into ?? list, is: of.id, values });
    if (!r.ok) return setNote({ text: r.message, error: true });
    if (then) return router.push(then(r.value, values));
    if (!loaded) return router.push(here);
    setLoaded(r.value);
    setTyped(typedFrom(of.blanks, r.value.values));
    setNote({ text: "Saved." });
  });
  const things = `${homeOf(scope)}/things`, on = (to: (saved: HeldThing, sent: HeldThing["values"]) => string) => (dirty ? save(to) : router.push(to(loaded!, loaded!.values)));
  const ways: Ways = { open: (id, b) => on((t, sent) => `${things}/${savedAs(id, sent, t.values)}${b?.place === "levels" ? "/map" : ""}`), make: (b, under) => on(({ id }) => `${things}/new?${new URLSearchParams({ ...(list === null ? (campaign ? { in: "campaign" } : {}) : { in: id }), field: b.key, ...(under === null ? {} : { under }) })}`) };
  const remove = async () => {
    if (!loaded || !(await confirm({ title: `Remove ${loaded.name}?`, message: `${pickedBy.length ? `It’s picked in ${pickedBy.join(", ")}, and won’t be any more. ` : ""}${loaded.onMaps.length ? `It’s on the map of ${loaded.onMaps.join(" and ")}, and comes off it. ` : ""}${goes.length ? `What’s only in it goes too: ${goes.join(", ")}. ` : ""}It stays in published versions.`, confirm: "Remove", danger: true }))) return;
    start(async () => {
      const r = await removeHeld(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.push(here);
    });
  };

  // Moved on the picture while it's open here: what's here is what it is now.
  useEffect(() => {
    if (dirty || !initial || !loaded || initial.revision <= loaded.revision) return;
    setLoaded(initial);
    setTyped(typedFrom(of.blanks, initial.values));
  }, [initial, loaded, dirty, of]);

  /** Saves what's here so that it can be left: the thing as it is then, or nothing when it couldn't be. */
  const keep: Keep = async () => {
    if (!dirty || !loaded) return loaded;
    const r = list === null ? await saveOwn(scope, loaded, filled(), campaign) : await saveHeld(scope, loaded, filled());
    if (!r.ok) { setNote({ text: r.message, error: true }); return null; }
    setLoaded(r.value);
    setTyped(typedFrom(of.blanks, r.value.values));
    return r.value;
  };
  // A level is seen as it is on the form, saved or not.
  const at = (place: HeldBlank["place"]) => { const b = of.blanks.find((x) => x.place === place); return b ? String(typed[b.key] ?? "") : undefined; }, picture = at("picture");
  const starts = of.blanks.find((x) => x.party === "level");
  const form = (
    <form className="flex flex-col gap-4" aria-busy={busy} onSubmit={(e) => { e.preventDefault(); save(); }}>
      <fieldset disabled={busy} className="m-0 min-w-0 border-0 p-0">
        <Section title={of.name}>
          {!of.blanks.length && <p className="m-0 text-small text-fg-secondary">{of.name} has no fields in the system yet.</p>}
          {of.blanks.map((b) => {
            if (leaves && b.leads === "from") return <div key={b.key} className="flex flex-col gap-1.5"><span className="text-label text-fg-secondary">{b.label}</span><p className="m-0 text-body text-fg">{leaves.name}, the level it’s on</p></div>;
            // Those are drawn, changed and removed on the map.
            if (board?.drawn.includes(b.key)) return null;
            const id = `held-${b.key}`, can = picks[b.key] ?? [];
            if (!b.type) return <div key={b.key} className="flex flex-col gap-1.5"><span className="text-label text-fg-secondary">{b.label}</span><p className="m-0 text-small text-fg-muted">{about(b)}</p></div>;
            if (b.type === "condition") return <ConditionField key={b.key} id={id} b={b} of={of} thing={loaded?.name ?? `New ${of.name}`} asking={asking!} media={library} value={typed[b.key] as TypedAsk} set={set(b.key)} />;
            if (b.type === "line") return <Points key={b.key} b={b} unit={unit} typed={typed[b.key] as string[]} set={set(b.key)} />;
            if (b.party === "area" && !around) return <StartsIn key={b.key} b={b} level={starts && (picks[starts.key] ?? []).find((x) => x.id === typed[starts.key])} drawn={!!loaded?.values[b.key] && loaded.values[starts!.key] === typed[starts!.key]} open={ways.open} />;
            if (b.party === "level") return <Starts key={b.key} id={id} b={b} ways={ways} picks={can} value={typed[b.key] as string} set={set(b.key)} />;
            if (b.type === "area") return <Reach key={b.key} id={id} b={b} unit={unit} typed={typed[b.key] as Record<string, string>} set={set(b.key)} />;
            if (b.type === "position") return <Where key={b.key} b={b} unit={unit} typed={typed[b.key] as Record<string, string>} set={set(b.key)} />;
            if (b.keys || b.many) return <div key={b.key} className="flex flex-col gap-1.5"><Several b={b} ways={ways} picks={can} media={library} id={id} typed={typed[b.key] as string[]} set={set(b.key)} /></div>;
            if (b.type === "media") return <div key={b.key} className="flex flex-col gap-1.5"><span className="text-label text-fg-secondary">{b.label}</span><Control b={b} picks={can} media={library} value={typed[b.key] as string} set={set(b.key)} /></div>;
            if (b.type === "pick") return <One key={b.key} id={id} label={b.label} b={b} under={null} ways={ways} picks={can} media={library} value={typed[b.key] as string} set={set(b.key)} />;
            return <Field key={b.key} id={id} label={b.label} hint={b.place === "scale" ? `How many ${unit} across the picture is.` : b.light ? LIGHT_HINTS[b.light] : b.effect ? EFFECT_HINTS[b.effect] : b.leads === "both" ? "Yes comes out at the nearest one there that leads back, no at the same position. Yes when it’s left open." : undefined}><Control b={b} picks={can} media={library} value={typed[b.key] as string} set={set(b.key)} /></Field>;
          })}
        </Section>
      </fieldset>
      <div className="flex items-center justify-end gap-3">
        {note && <span className={note.error ? "text-small text-danger" : "text-small text-success"} role={note.error ? "alert" : "status"}>{note.text}</span>}
        {loaded && !around && list !== null && <Button type="button" kind="danger" disabled={busy} onClick={remove}>Remove</Button>}
        <Button kind="primary" type="submit" disabled={busy || !dirty}>{loaded ? "Save" : `Add ${of.name}`}</Button>
      </div>
    </form>
  );
  if (around) return around(form, keep);
  if (picture === undefined) return form;
  const without = of.blanks.find((x) => x.light === "without"), light = without && String(typed[without.key] ?? "").trim();
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <LevelBoard scope={scope} board={board} url={assets.find((a) => a.id === picture)?.url ?? null} across={Number(at("scale")) || null} unit={unit} keep={keep} without={light ? Number(light) : null} />
      {form}
    </div>
  );
}
