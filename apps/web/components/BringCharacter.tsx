"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Bringable, MakeOptions } from "@wanderlust/contracts";
import { bringCharacter } from "../app/players-actions";

/**
 * F6a1b: a joined player brings one of their Tavern characters in this world into the campaign (decision 6). One that
 * has played here comes back as it was here; any other keeps its name, words and pictures, and its creature and
 * profession only if this campaign has them: otherwise the player chooses again.
 */
export function BringCharacter({ w, c, bringable, options }: { w: string; c: string; bringable: Bringable; options: MakeOptions }) {
  const router = useRouter();
  const [note, setNote] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const [choice, setChoice] = useState<Record<string, { creature: string; profession: string }>>(() =>
    Object.fromEntries(bringable.characters.map((x) => [x.id, { creature: x.creature ?? "", profession: x.profession ?? "" }])));
  const bring = (id: string) => start(async () => {
    const ch = choice[id]!;
    const r = await bringCharacter(w, c, { character: id, creature: ch.creature || (bringable.characters.find((x) => x.id === id)?.creature ?? ""), profession: ch.profession || null });
    setNote(r.ok ? null : r.message);
    if (r.ok) router.refresh();
  });
  return (
    <ul className="plain">
      {bringable.characters.map((x) => (
        <li key={x.id}>
          <strong>{x.name}</strong>{" "}
          {x.back ? <span className="muted">has played {options.campaignName} before and comes back as they were</span> : (
            <>
              <select aria-label={`${x.name}'s creature`} value={choice[x.id]!.creature} onChange={(e) => setChoice({ ...choice, [x.id]: { ...choice[x.id]!, creature: e.target.value } })}>
                <option value="" disabled>Choose a creature</option>
                {options.creatures.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
              </select>
              <select aria-label={`${x.name}'s profession`} value={choice[x.id]!.profession} onChange={(e) => setChoice({ ...choice, [x.id]: { ...choice[x.id]!, profession: e.target.value } })}>
                <option value="">No profession</option>
                {options.professions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </>
          )}{" "}
          <button type="button" className="small" disabled={busy || (!x.back && !choice[x.id]!.creature)} onClick={() => bring(x.id)}>Bring {x.name}</button>
        </li>
      ))}
      {note && <li role="alert" className="error">{note}</li>}
    </ul>
  );
}
