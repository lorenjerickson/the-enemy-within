"use client";
import { useEffect, useRef, useState } from "react";
import { cx } from "@wanderlust/ui";

/** How long after the last key what's typed is saved. */
const PAUSE = 800;
/** Words that are saved as they're typed: soon after the last key, and at once when they're left. `may`: whether they can be saved as they are. */
function useSaved(given: string, save: (s: string) => void, may: (s: string) => boolean = () => true) {
  const [typed, setTyped] = useState<string | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined), waits = useRef<string | null>(null), send = useRef(save), sent = useRef(given);
  send.current = save;
  const flush = () => { clearTimeout(timer.current); const s = waits.current; waits.current = null; if (s !== null && s !== sent.current) { sent.current = s; send.current(s); } };
  // What was saved comes back, or someone else changed it.
  useEffect(() => { if (waits.current === null) { sent.current = given; setTyped(null); } }, [given]);
  useEffect(() => flush, []); // eslint-disable-line react-hooks/exhaustive-deps
  return {
    value: typed ?? given,
    type: (s: string) => { setTyped(s); clearTimeout(timer.current); waits.current = may(s) ? s : null; if (may(s)) timer.current = setTimeout(flush, PAUSE); },
    leave: () => { flush(); if (typed !== null && !may(typed)) setTyped(sent.current); },
  };
}
const TITLE = "-ml-2.5 block h-11 w-full max-w-[420px] rounded-[6px] border bg-transparent px-2.5 font-sans text-display text-fg outline-none placeholder:text-fg-muted focus:border-amber focus:bg-surface-2";

/** A page's name, changed right where it is. It always has one. */
export function SavedTitle({ label, value, save }: { label: string; value: string; save: (s: string) => void }) {
  const it = useSaved(value, (s) => save(s.trim()), (s) => !!s.trim());
  return <h1 className="m-0 min-w-0 flex-1"><input aria-label={label} title="Rename" autoComplete="off" maxLength={200} value={it.value} onChange={(e) => it.type(e.target.value)} onBlur={it.leave} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} className={cx(TITLE, "border-transparent hover:border-line")} /></h1>;
}
/** Naming something is what makes it. `make` says what went wrong, or else how to go to what it made: not when they’ve gone somewhere else since. */
export function NewTitle({ label, make }: { label: string; make: (name: string) => Promise<string | (() => void)> }) {
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [problem, setProblem] = useState(""), making = useRef(false), box = useRef<HTMLInputElement>(null);
  const here = useRef(true);
  useEffect(() => { here.current = true; box.current?.focus(); return () => { here.current = false; }; }, []);
  const go = async () => {
    if (!text.trim() || making.current) return;
    making.current = true;
    setBusy(true);
    setProblem("");
    const made = await make(text.trim()).catch(() => "That wasn’t saved. Check your connection, then try again.");
    if (typeof made !== "string") return here.current ? made() : undefined;
    making.current = false;
    setBusy(false);
    setProblem(made);
  };
  return (
    <div className="min-w-0 flex-1">
      <h1 className="m-0"><input ref={box} aria-label={label} placeholder={label} autoComplete="off" maxLength={200} readOnly={busy} value={text} onChange={(e) => setText(e.target.value)} onBlur={() => void go()} onKeyDown={(e) => { if (e.key === "Enter") void go(); }} className={cx(TITLE, "border-line bg-surface-2")} /></h1>
      {problem && <p role="alert" className="m-0 mt-1.5 text-small text-danger">{problem}</p>}
    </div>
  );
}
/** Some of what's written about something. */
export function SavedArea({ id, label, hint, value, save, disabled }: { id: string; label: string; /** Said under its label. */ hint?: string; value: string; save: (s: string) => void; disabled?: boolean }) {
  const it = useSaved(value, save);
  return (
    <div className={cx("flex min-w-0 flex-col gap-1", disabled && "opacity-50")}>
      <label htmlFor={id} className="text-small text-fg-secondary">{label}</label>
      {hint && <span id={`${id}-hint`} className="-mt-0.5 text-[12px] leading-4 text-fg-muted">{hint}</span>}
      <textarea id={id} aria-describedby={hint ? `${id}-hint` : undefined} disabled={disabled} rows={3} value={it.value} onChange={(e) => it.type(e.target.value)} onBlur={it.leave} className="min-h-[84px] w-full resize-y rounded-[6px] border border-line bg-surface-2 px-3 py-2 font-sans text-small text-fg outline-none focus:border-amber" />
    </div>
  );
}
