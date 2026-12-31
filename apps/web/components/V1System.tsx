"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import type { StartingPoint } from "@wanderlust/contracts";
import { Button, Field, Input, buttonClasses, cx } from "@wanderlust/ui";
import { createSystem } from "../app/actions";


/**
 * V1 (frame 1): New system's form. "Start from" is any system I have access to of my own or
 * nothing; "Create system" waits for a name and a choice.
 */
export function NewSystemForm({ points }: { points: StartingPoint[] }) {
  const [name, setName] = useState("");
  const [from, setFrom] = useState<string | null>(null);
  const [measures, setMeasures] = useState<"metric" | "imperial" | null>(null);
  const [outcome, run, pending] = useActionState(createSystem, {});
  // V4a (frame 1): a system from nothing chooses how it measures; a copy measures as its source does.
  const scratch = from === "nothing";
  const ready = name.trim().length > 0 && !!from && (!scratch || !!measures);
  const measuring = [
    { id: "metric" as const, title: "Metric", line: `Decimeters, meters, kilometers; grams, kilograms, metric tons. Everything built on ${name.trim() || "it"} uses them.` },
    { id: "imperial" as const, title: "Imperial", line: "Inches, feet, yards, miles; ounces, pounds, tons." },
  ];
  const choices = [
    { id: "nothing", title: "Nothing yet", line: "Only what the app brings to every system. You draw the rest." },
    ...points.map((p) => ({ id: p.id, title: `A copy of ${p.name}`, line: `${p.line} What you’ve drawn comes with the copy, and the original never changes.` })),
  ];
  return (
    <form action={run} className="flex max-w-[960px] flex-col gap-6" aria-busy={pending}>
      <Field id="system-name" label="Name" className="max-w-[640px]">
        <Input name="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus autoComplete="off" />
      </Field>
      <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
        <legend className="mb-1.5 p-0 text-label text-fg-secondary">Start from</legend>
        <div className="grid gap-3 md:grid-cols-2">
          {choices.map((c) => (
            <label key={c.id} className={cx(
              "flex cursor-pointer flex-col gap-1 rounded-[8px] border px-4 py-3.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-amber",
              from === c.id ? "border-amber bg-amber-tint" : "border-line bg-surface-1 hover:bg-surface-2",
            )}>
              <input type="radio" name="from" value={c.id} checked={from === c.id} onChange={() => setFrom(c.id)} className="sr-only" />
              <span className="text-body-strong text-fg">{c.title}</span>
              <span className="text-small text-fg-secondary">{c.line}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {scratch && (
        <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0">
          <legend className="mb-1.5 p-0 text-label text-fg-secondary">Measures in</legend>
          <div className="grid gap-3 md:grid-cols-2">
            {measuring.map((c) => (
              <label key={c.id} className={cx(
                "flex cursor-pointer flex-col gap-1 rounded-[8px] border px-4 py-3.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-amber",
                measures === c.id ? "border-amber bg-amber-tint" : "border-line bg-surface-1 hover:bg-surface-2",
              )}>
                <input type="radio" name="measures" value={c.id} checked={measures === c.id} onChange={() => setMeasures(c.id)} className="sr-only" />
                <span className="text-body-strong text-fg">{c.title}</span>
                <span className="text-small text-fg-secondary">{c.line}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {from && !scratch && <p className="m-0 text-small text-fg-secondary">The copy measures as its source does.</p>}
      {outcome.error && <p className="m-0 text-small text-danger" role="alert">{outcome.error}</p>}
      <div className="flex items-center gap-3">
        <Button type="submit" kind="primary" disabled={!ready || pending} aria-describedby={ready ? undefined : "create-system-waits"}>Create system</Button>
        <Link href="/systems" className={buttonClasses("ghost")}>Cancel</Link>
        {!ready && <span id="create-system-waits" className="text-small text-fg-secondary">{!name.trim() ? "Name it first." : !from ? "Choose what it starts from." : "Choose how it measures."}</span>}
      </div>
    </form>
  );
}
