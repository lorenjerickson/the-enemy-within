import type { EffectFields } from "@tew/services/catalog";
import { DEFAULT_LIFECYCLE, forRounds, type Modifier } from "@tew/engine/effects";
import { MADE_EFFECT, checkRule, compile, type Filled } from "@/lib/effectGrammar";
import { currentScope, services } from "@/lib/services";

/**
 * An effect's rules (the builder's filled sentences), each checked and compiled to modifiers. A shortcut that makes
 * its own stacking effect ("your defense increases by 1 for 3 rounds") saves that effect (or reuses one of its name)
 * and points the rule at it. Throws on a rule that isn't finished, can't run yet, or names an effect not in the catalog.
 */
export function rulesToModifiers(rules: Filled[]): Modifier[] {
  const scope = currentScope(), effects = services.effects.effects(scope), effectId = (name: string) => effects.find((e) => e.name === name)?.id ?? -1;
  return rules.flatMap((rule, i) => {
    const problem = checkRule(rule);
    if (problem) throw new Error(`Rule ${i + 1} isn't finished: ${problem}`);
    const out = compile(rule, effectId);
    if (!out.modifiers.length) throw new Error(`Rule ${i + 1} can't be saved yet: ${out.notes.join("; ") || "the engine can't run it"}`);
    // A shortcut ("your defense increases by 1 for 3 rounds") makes its stacking effect (or reuses one of that name).
    if (out.creates) {
      const made = out.creates;
      const madeId = effects.find((e) => e.name === made.name)?.id ?? services.effects.save(scope, null, { ...DEFAULT_LIFECYCLE, ...forRounds(1), name: made.name, description: "Made by an effect's rule.", modifiers: made.modifiers as EffectFields["modifiers"], ...forRounds(made.rounds), reapply: made.reapply, stackLimit: made.stack_limit });
      out.modifiers = out.modifiers.map((m) => ("effect" in m && m.effect === MADE_EFFECT ? { ...m, effect: madeId } : m));
    }
    if (out.modifiers.some((m) => "effect" in m && m.effect === -1)) throw new Error(`Rule ${i + 1}: that effect isn't in the catalog`);
    return out.modifiers;
  });
}
