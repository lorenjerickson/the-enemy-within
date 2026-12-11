"use client";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

/** What a confirmation asks (Loren, 2026-12-11: a styled dialog for the whole app, instead of the browser's). */
export type Ask = { title: string; message?: string; confirm: string; cancel?: string; danger?: boolean };
type Confirm = (ask: Ask) => Promise<boolean>;

const Ctx = createContext<Confirm>(async () => false);
/** `const confirm = useConfirm(); if (await confirm({ title, confirm: "Publish" })) …` */
export const useConfirm = () => useContext(Ctx);

/** One modal dialog for the app, opened by useConfirm(). Escape or Cancel answers no; focus starts on Cancel. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const answer = useRef<(yes: boolean) => void>(() => {});
  const [ask, setAsk] = useState<Ask | null>(null);

  const confirm = useCallback<Confirm>((a) => {
    answer.current(false);
    setAsk(a);
    queueMicrotask(() => dialog.current?.showModal());
    return new Promise<boolean>((resolve) => (answer.current = resolve));
  }, []);
  const close = (yes: boolean) => {
    dialog.current?.close();
    answer.current(yes);
    answer.current = () => {};
  };

  return (
    <Ctx.Provider value={confirm}>
      {children}
      <dialog ref={dialog} className="confirm" aria-labelledby="confirm-title" onCancel={(e) => { e.preventDefault(); close(false); }}>
        {ask && (
          <>
            <h2 id="confirm-title">{ask.title}</h2>
            {ask.message && <p>{ask.message}</p>}
            <p className="actions end">
              <button type="button" className="secondary" autoFocus onClick={() => close(false)}>{ask.cancel ?? "Cancel"}</button>
              <button type="button" className={ask.danger ? "danger solid" : undefined} onClick={() => close(true)}>{ask.confirm}</button>
            </p>
          </>
        )}
      </dialog>
    </Ctx.Provider>
  );
}
