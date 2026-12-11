"use client";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

/** What a confirmation asks (Loren, 2026-12-11: a styled dialog for the whole app, instead of the browser's). */
export type Ask = { title: string; message?: string; confirm: string; cancel?: string; danger?: boolean };
/** A confirmation that also asks for some words (a session's summary, G4). */
export type AskFor = Ask & { label: string; value?: string; maxLength?: number };
type Confirm = (ask: Ask) => Promise<boolean>;
type Prompt = (ask: AskFor) => Promise<string | null>;

const Ctx = createContext<{ confirm: Confirm; prompt: Prompt }>({ confirm: async () => false, prompt: async () => null });
/** `const confirm = useConfirm(); if (await confirm({ title, confirm: "Publish" })) …` */
export const useConfirm = () => useContext(Ctx).confirm;
/** `const prompt = usePrompt(); const summary = await prompt({ title, label: "Summary", confirm: "End session" })`: null if cancelled. */
export const usePrompt = () => useContext(Ctx).prompt;

/** One modal dialog for the app, opened by useConfirm() or usePrompt(). Escape or Cancel answers no; focus starts on
 * Cancel, or in the text when there is one. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const answer = useRef<(yes: boolean) => void>(() => {});
  const [ask, setAsk] = useState<(Ask & Partial<AskFor>) | null>(null);
  const [text, setText] = useState("");

  const open = useCallback((a: Ask & Partial<AskFor>) => {
    answer.current(false);
    setAsk(a);
    setText(a.value ?? "");
    queueMicrotask(() => dialog.current?.showModal());
    return new Promise<boolean>((resolve) => (answer.current = resolve));
  }, []);
  const textRef = useRef(text);
  textRef.current = text;
  const confirm = useCallback<Confirm>((a) => open(a), [open]);
  const prompt = useCallback<Prompt>(async (a) => ((await open(a)) ? textRef.current.trim() : null), [open]);
  const close = (yes: boolean) => {
    dialog.current?.close();
    answer.current(yes);
    answer.current = () => {};
  };

  return (
    <Ctx.Provider value={{ confirm, prompt }}>
      {children}
      <dialog ref={dialog} className="confirm" aria-labelledby="confirm-title" onCancel={(e) => { e.preventDefault(); close(false); }}>
        {ask && (
          <form method="dialog" onSubmit={(e) => { e.preventDefault(); close(true); }}>
            <h2 id="confirm-title">{ask.title}</h2>
            {ask.message && <p>{ask.message}</p>}
            {ask.label !== undefined && (
              <label className="prompt">{ask.label}
                <textarea autoFocus rows={4} value={text} maxLength={ask.maxLength} onChange={(e) => setText(e.target.value)} />
              </label>
            )}
            <p className="actions end">
              <button type="button" className="secondary" autoFocus={ask.label === undefined} onClick={() => close(false)}>{ask.cancel ?? "Cancel"}</button>
              <button type="submit" className={ask.danger ? "danger solid" : undefined}>{ask.confirm}</button>
            </p>
          </form>
        )}
      </dialog>
    </Ctx.Provider>
  );
}
