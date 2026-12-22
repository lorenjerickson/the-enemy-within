"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import type { SharedSystem } from "@wanderlust/contracts";
import { Button, Field, Input, buttonClasses, cx } from "@wanderlust/ui";
import { createWorldOnSystem } from "../app/actions";

/** W1: New world's form: "Create world" stays disabled until the world has a name and a system. */
export function NewWorldForm({ systems }: { systems: SharedSystem[] }) {
  const [name, setName] = useState("");
  const [system, setSystem] = useState<string | null>(systems.length === 1 ? systems[0]!.id : null);
  const [outcome, run, pending] = useActionState(createWorldOnSystem, {});
  const ready = name.trim().length > 0 && !!system;
  return (
    <form action={run} className="flex max-w-[960px] flex-col gap-6" aria-busy={pending}>
      <Field id="world-name" label="Name" className="max-w-[640px]">
        <Input name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus autoComplete="off" />
      </Field>
      <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
        <legend className="mb-1.5 p-0 text-label text-fg-secondary">Played on</legend>
        <div className="grid gap-3 md:grid-cols-2">
          {systems.map((s) => (
            <label
              key={s.id}
              className={cx(
                "flex cursor-pointer flex-col gap-1 rounded-[8px] border px-4 py-3.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-amber",
                system === s.id ? "border-amber bg-amber-tint" : "border-line bg-surface-1 hover:bg-surface-2",
              )}
            >
              <input type="radio" name="systemId" value={s.id} checked={system === s.id} onChange={() => setSystem(s.id)} className="sr-only" />
              <span className="text-body-strong text-fg">{s.name}</span>
              <span className="text-small text-fg-secondary">{s.line}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {outcome.error && <p className="m-0 text-small text-danger" role="alert">{outcome.error}</p>}
      <div className="flex items-center gap-3">
        <Button type="submit" kind="primary" disabled={!ready || pending} aria-describedby={ready ? undefined : "create-world-waits"}>Create world</Button>
        <Link href="/" className={buttonClasses("ghost")}>Cancel</Link>
        {!ready && <span id="create-world-waits" className="text-small text-fg-secondary">{name.trim() ? "Choose what it's played on." : "Name it first."}</span>}
      </div>
    </form>
  );
}
