import type { WorldScope } from "@tew/services/scope";
import type { Action, ActionGrantor } from "@tew/domain";
import { describeEffect, wearsOff, type Effect } from "@tew/engine/effects";
import { deleteAction, submitAction } from "./actions";
import type { EffectOption } from "./EffectChips";
import ActionInterview from "./ActionInterview";
import { gearOf } from "@/lib/actionCard";
import { actionSentence } from "@/lib/actionSummary";
import { currentScope, services } from "@/lib/services";

/** Every catalog effect; an action can put on only those lasting rounds (and keeps any it already grants), the rest
 * are listed greyed out with why (they're for items or creatures). */
function effectOptions(effects: Effect[], grants: { id: number }[]): EffectOption[] {
  return effects.map((e) => ({
    id: e.id, name: e.name, about: describeEffect((e)) || e.description, description: e.description,
    unavailable: wearsOff(e) || grants.some((x) => x.id === e.id) ? undefined : "permanent: for items and creatures",
  }));
}

/** Lists, adds and edits the actions a grantor (a rank, an item or a creature) grants. */
export default function ActionsSection({ by, actions, scope = currentScope(), readOnly = false }: { by: ActionGrantor; actions: Action[]; scope?: WorldScope; readOnly?: boolean }) {
  const effects = services.effects.effects(scope);
  const toApply = new Map(effects.map((e) => [e.id as number, (e)]));
  return (
    <div className="space-y-2">
      <h3 className="font-semibold">Actions</h3>
      {actions.length === 0 && <p className="text-sm opacity-60">None</p>}
      {readOnly && actions.map((a) => ( // a world item's or creature's, in a campaign (P5b-6a): what it grants, nothing to change
        <div key={a.id}>
          <span className="font-medium">{a.name}</span>{" "}
          <span className="text-sm opacity-70">{actionSentence(gearOf(a, (id) => toApply.get(id)))}</span>
          {a.description && <div className="text-sm opacity-60">{a.description}</div>}
        </div>
      ))}
      {!readOnly && actions.map((a) => (
        <div key={`${a.id}:${JSON.stringify(a)}`} className="flex items-start gap-2">
          <details className="flex-1">
            <summary className="link link-hover list-none">
              <span className="font-medium">{a.name}</span>{" "}
              <span className="text-sm opacity-70">{actionSentence(gearOf(a, (id) => toApply.get(id)))}</span>
              {a.description && <div className="text-sm opacity-60">{a.description}</div>}
            </summary>
            <ActionInterview action={submitAction.bind(null, by, a.id)} initial={a} catalogEffects={effects} effectOptions={effectOptions(effects, a.effects)} itemOwned={by.kind === "item"} catalog={effects} />
          </details>
          <form action={deleteAction.bind(null, by, a.id)}>
            <button className="btn btn-ghost btn-xs">Remove</button>
          </form>
        </div>
      ))}
      {!readOnly && <details key={actions.length}>
        <summary className="btn btn-ghost btn-xs">+ Add action</summary>
        <ActionInterview action={submitAction.bind(null, by, null)} catalogEffects={effects} effectOptions={effectOptions(effects, [])} itemOwned={by.kind === "item"} catalog={effects} />
      </details>}
    </div>
  );
}
