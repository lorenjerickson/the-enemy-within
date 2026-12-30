"use client";
import { byName } from "@wanderlust/contracts";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { CreateHeld, HeldBlank, HeldList, HeldThing, MediaAsset } from "@wanderlust/contracts";
import { Button, Field, Input, Section, Select } from "@wanderlust/ui";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import { addHeld, removeHeld, saveHeld, saveOwn } from "../app/holds-actions";
import { savedAs, typedFrom, valuesFrom, type Choice, type Typed, type TypedAsk } from "../lib/held";
import { useConfirm } from "./Confirm";
import { ConditionField, type Asking } from "./ConditionField";
import { LevelPicture } from "./LevelPicture";
import { MediaField } from "./MediaField";
import { useTokenSpace } from "./SystemLists";

/** The world's media, and how something new joins it. */
export type Media = { worldId: string; assets: MediaAsset[]; added: (a: MediaAsset) => void };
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
  return <Input {...rest} type={b.type === "number" ? "number" : "text"} step={b.type === "number" ? "any" : undefined} placeholder={b.type === "dice" ? "Like 2d6 + 1" : undefined} value={value} onChange={(e) => set(e.target.value)} />;
}

/** Going to one of the world's things, and making a new one where it lives. */
type Ways = { open: (id: string) => void; make: (b: HeldBlank, under: string | null) => void };
const newOne = (b: HeldBlank) => (b.of.length === 1 ? `New ${b.holds}` : "New…");

/** A field, or one key of it, that holds one thing: a new one made there, or one that's there already. */
function One({ id, label, b, under, ways, picks, media, value, set }: { id: string; label: string; b: HeldBlank; under: string | null; ways: Ways; picks: Choice[]; media: Media; value: string; set: (v: string) => void }) {
  const make = <Button type="button" aria-label={`${newOne(b)}, for ${label}`} onClick={() => ways.make(b, under)}>{newOne(b)}</Button>;
  if (!picks.length && !value) return <div className="flex flex-col gap-1.5"><span className="text-label text-fg-secondary">{label}</span><span>{make}</span></div>;
  return (
    <div className="flex items-end gap-2">
      <Field id={id} label={label} className="grow"><Control b={b} picks={picks} media={media} value={value} set={set} /></Field>
      {value ? <Button type="button" aria-label={`Open ${label}`} onClick={() => ways.open(value)}>Open</Button> : make}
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
              {b.type === "pick" && v && <Button type="button" kind="ghost" aria-label={`Open ${b.label} ${i + 1}`} onClick={() => ways.open(v)}>Open</Button>}
              <Button type="button" kind="ghost" aria-label={`${picks.find((p) => p.id === v)?.own ? "Remove" : "Take out"} ${b.label} ${i + 1}`} onClick={() => set((typed as string[]).filter((_, n) => n !== i))}>{picks.find((p) => p.id === v)?.own ? "Remove" : "Take out"}</Button>
            </div>
          ))}
          <span className="flex gap-2">{b.type === "pick" && <Button type="button" onClick={() => ways.make(b, null)}>{newOne(b)}</Button>}{(b.type !== "pick" || there.length > 0) && <Button type="button" onClick={() => set([...(typed as string[]), ""])}>{b.type === "pick" ? (there.every((p) => p.copy) ? "Add a copy" : "Add one that’s there") : `Add to ${b.label}`}</Button>}</span>
        </>
      )}
    </fieldset>
  );
}

/** Why a field that holds something can't be filled in. */
function about(b: HeldBlank): string | null {
  const what = `${b.keys ? "a map to " : b.many ? "a list of " : ""}${b.holds}`;
  if (!b.type) return `Holds ${what}. It isn’t filled in here.`;
  return null;
}

/** One of the things a world holds, or a new one, or (with no `list`) the world itself: the fields its entity has, each by its type. Everything shown is saved. */
export function HeldEditor({ worldId, here, list, into = null, of, initial, picks, media, asking = null, pickedBy, goes = [] }: { worldId: string; here: string; list: string | null; /** Where a new one is made, when that's in a field and not in a list. */ into?: Exclude<CreateHeld["in"], string> | null; of: Pick<HeldList["can"][number], "id" | "name" | "blanks">; initial: HeldThing | null; picks: Record<string, Choice[]>; media: MediaAsset[]; /** What a condition can be, when a field holds one. */ asking?: Asking | null; /** What has this one picked. */ pickedBy: string[]; /** What else goes with it. */ goes?: string[] }) {
  const router = useRouter(), confirm = useConfirm(), { unit } = useTokenSpace();
  const [loaded, setLoaded] = useState(initial);
  const [typed, setTyped] = useState<Typed>(() => typedFrom(of.blanks, initial?.values ?? {}));
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [assets, setAssets] = useState(media), library = { worldId, assets, added: (a: MediaAsset) => setAssets((all) => byName([a, ...all])) };
  const [busy, start] = useTransition();
  const dirty = !loaded || JSON.stringify(typed) !== JSON.stringify(typedFrom(of.blanks, loaded.values));
  const set = (key: string) => (v: Typed[string]) => { setNote(null); setTyped((t) => ({ ...t, [key]: v })); };

  /** Saves what's here, then goes back to where it's listed, or on to `then`. */
  const save = (then?: (saved: HeldThing, sent: HeldThing["values"]) => string) => start(async () => {
    const values = valuesFrom(of.blanks, typed, asking?.asks), r = list === null ? await saveOwn(worldId, loaded!, values) : loaded ? await saveHeld(worldId, loaded, values) : await addHeld(worldId, { in: into ?? list, is: of.id, values });
    if (!r.ok) return setNote({ text: r.message, error: true });
    if (then) return router.push(then(r.value, values));
    if (!loaded) return router.push(here);
    setLoaded(r.value);
    setTyped(typedFrom(of.blanks, r.value.values));
    setNote({ text: "Saved." });
  });
  const things = `/worlds/${worldId}/things`, on = (to: (saved: HeldThing, sent: HeldThing["values"]) => string) => (dirty ? save(to) : router.push(to(loaded!, loaded!.values)));
  const ways: Ways = { open: (id) => on((t, sent) => `${things}/${savedAs(id, sent, t.values)}`), make: (b, under) => on(({ id }) => `${things}/new?${new URLSearchParams({ ...(list === null ? {} : { in: id }), field: b.key, ...(under === null ? {} : { under }) })}`) };
  const remove = async () => {
    if (!loaded || !(await confirm({ title: `Remove ${loaded.name}?`, message: `${pickedBy.length ? `It’s picked in ${pickedBy.join(", ")}, and won’t be any more. ` : ""}${loaded.onMaps.length ? `It’s on the map of ${loaded.onMaps.join(" and ")}, and comes off it. ` : ""}${goes.length ? `What’s only in it goes too: ${goes.join(", ")}. ` : ""}It stays in published versions.`, confirm: "Remove", danger: true }))) return;
    start(async () => {
      const r = await removeHeld(worldId, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.push(here);
    });
  };

  // A level is seen as it is on the form, saved or not.
  const at = (place: HeldBlank["place"]) => { const b = of.blanks.find((x) => x.place === place); return b ? String(typed[b.key] ?? "") : undefined; }, picture = at("picture");
  const form = (
    <form className="flex flex-col gap-4" aria-busy={busy} onSubmit={(e) => { e.preventDefault(); save(); }}>
      <fieldset disabled={busy} className="m-0 min-w-0 border-0 p-0">
        <Section title={of.name}>
          {!of.blanks.length && <p className="m-0 text-small text-fg-secondary">{of.name} has no fields in the system yet.</p>}
          {of.blanks.map((b) => {
            const id = `held-${b.key}`, can = picks[b.key] ?? [];
            if (!b.type) return <div key={b.key} className="flex flex-col gap-1.5"><span className="text-label text-fg-secondary">{b.label}</span><p className="m-0 text-small text-fg-muted">{about(b)}</p></div>;
            if (b.type === "condition") return <ConditionField key={b.key} id={id} b={b} of={of} thing={loaded?.name ?? `New ${of.name}`} asking={asking!} media={library} value={typed[b.key] as TypedAsk} set={set(b.key)} />;
            if (b.keys || b.many) return <div key={b.key} className="flex flex-col gap-1.5"><Several b={b} ways={ways} picks={can} media={library} id={id} typed={typed[b.key] as string[]} set={set(b.key)} /></div>;
            if (b.type === "media") return <div key={b.key} className="flex flex-col gap-1.5"><span className="text-label text-fg-secondary">{b.label}</span><Control b={b} picks={can} media={library} value={typed[b.key] as string} set={set(b.key)} /></div>;
            if (b.type === "pick") return <One key={b.key} id={id} label={b.label} b={b} under={null} ways={ways} picks={can} media={library} value={typed[b.key] as string} set={set(b.key)} />;
            return <Field key={b.key} id={id} label={b.label} hint={b.place === "scale" ? `How many ${unit} across the picture is.` : undefined}><Control b={b} picks={can} media={library} value={typed[b.key] as string} set={set(b.key)} /></Field>;
          })}
        </Section>
      </fieldset>
      <div className="flex items-center justify-end gap-3">
        {note && <span className={note.error ? "text-small text-danger" : "text-small text-success"} role={note.error ? "alert" : "status"}>{note.text}</span>}
        {loaded && list !== null && <Button type="button" kind="danger" disabled={busy} onClick={remove}>Remove</Button>}
        <Button kind="primary" type="submit" disabled={busy || !dirty}>{loaded ? "Save" : `Add ${of.name}`}</Button>
      </div>
    </form>
  );
  if (picture === undefined) return form;
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <LevelPicture url={assets.find((a) => a.id === picture)?.url ?? null} across={Number(at("scale")) || null} unit={unit} />
      {form}
    </div>
  );
}
