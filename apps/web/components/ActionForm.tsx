"use client";
import { useActionState, type ReactNode } from "react";
import type { Outcome } from "../app/actions";

/** A form that runs a server action and shows its outcome under it. */
export function ActionForm({ action, children, className }: {
  action: (prev: Outcome, f: FormData) => Promise<Outcome>; children: ReactNode; className?: string;
}) {
  const [outcome, run, pending] = useActionState(action, {});
  return (
    <form action={run} className={className} aria-busy={pending}>
      <fieldset disabled={pending}>{children}</fieldset>
      {outcome.error && <p className="error" role="alert">{outcome.error}</p>}
      {outcome.done && <p className="done" role="status">{outcome.done}</p>}
    </form>
  );
}
