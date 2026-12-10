import type { WorldScope } from "@tew/services/scope";
import { getStandingUses } from "@/lib/db/effects";
import { currentScope, services } from "@/lib/services";
import { saveStandingEffects } from "./standingActions";
import StandingEffectsForm from "./StandingEffectsForm";
import { effectText } from "@/lib/effectGrammar";

/**
 * The effects an item gives whoever has it equipped, or a creature always has: fire resistance, immune to poison,
 * +1 defense. Any catalog effect can be granted (E6-4): when it's active is the grant's (while equipped, innately), not
 * the effect's duration. Each is the item's or creature's own copy, tunable in place (backlog W).
 */
export default function StandingEffects({ owner, scope = currentScope(), readOnly = false }: { owner: { item_id: number } | { creature_id: number }; scope?: WorldScope; readOnly?: boolean }) {
  const uses = getStandingUses(owner);
  const effects = services.effects.effects(scope);
  return (
    <div className="space-y-2" data-standing-effects>
      <h3 className="font-semibold">{"item_id" in owner ? "Effects while equipped" : "Always has these effects"}</h3>
      {readOnly ? ( // a world item's or creature's, in a campaign (P5b-6a): only what it gives
        uses.length === 0 ? <p className="text-sm opacity-60">None</p> : uses.map((u) => {
          const e = u.copy ?? effects.find((x) => x.id === u.id);
          return e && <div key={u.id} className="text-sm"><span className="font-medium">{e.name}</span> <span className="opacity-60">{effectText(e) || e.description}</span></div>;
        })
      ) : <StandingEffectsForm key={uses.map((u) => u.id).join()} action={saveStandingEffects.bind(null, owner)} effects={effects} uses={uses} kind={"item_id" in owner ? "item" : "creature"} />}
    </div>
  );
}
