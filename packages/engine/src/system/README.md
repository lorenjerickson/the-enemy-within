# Bundle interpreter

Two parts of `turn-of-the-century-v1.json` now run from data and give the same results as today's engine: the attack chain, and the end-of-round effect tick with the concentration check that follows it.

## Files

- `interpreter.ts`: loads a bundle's formulas and rules, and handles an event by draining every event it leads to, depth first, up to a depth cap of 50. Steps: `if`, `let`, `forEach`, `set`, `throw`, `save` (with `onPass` and `onFail`) and `emit`. A rule using a step it doesn't know yet is left out and listed in `skipped`.
- `expr.ts`: the bundle's expression language, parsed and run without `new Function`. An expression sees only the scope it is given; unknown names, `constructor`, `prototype` and `__proto__`, assignments, `new` and statements are refused.
- `validate.ts`: checks a bundle whole before it loads: every emitted event is declared and its roles filled, every rule hears a declared event, every input kind exists, every expression parses, and every name is known where it is used. `loadSystem` refuses a bundle with problems (`BundleError`), listing each one.
- `engineAdapter.ts`: the platform side, built on today's engine types. `modifiers(c, kind)` is the one accessor the formulas read through, and `fold` applies each recorded event to state: health, effects coming and going, rounds left, and who was hurt this tick. Sight, reach and the round budget are stubs, because these tests have no map.
- `../../tests/bundle.test.ts`: the attack-chain tests (1 to 5 under Result).
- `../../tests/bundleTick.test.ts`: the tick and concentration test (6 under Result).
- `../../tests/expr.test.ts`: the language, hostile expressions (`globalThis`, `process`, `constructor`, `__proto__`, statements), and the whole-bundle checks.

## Running it

`pnpm --filter @wanderlust/engine test`. The bundle sits beside the interpreter, as `turn-of-the-century-v1.json`. Nothing else in the engine changed.

The extraction notes, the generator that wrote the bundle, and the bundle and expression checkers are in the project files (`system-bundle/`).

## Result

All 19 bundle and existing tests below pass on Node 22: the seven bundle tests, plus today's `rules`, `health` and `dice` tests, unchanged.

1. `rules.test`'s actor, through the bundle's formulas, gets defense 18 and damage 5.
2. `health.test`'s damage cases, through `damage.apply` and `health.down`, give the same results as `changeHealth`.
3. The bundle's own specs for crits, fumbles and advantage pass.
4. 5,000 seeded attacks give the same results as `rulesOf` plus `resolveRound`'s hit and crit lines, `afterResist` and `changeHealth`. Each attack is built at random from:
   - attributes;
   - 3 weapons and 3 armours;
   - 9 attacker statuses: Bless, advantage and disadvantage, crit range 19, sets, caps and boosts on Might, ×½ and ×2 damage;
   - 6 target statuses: Exposed, Dodging, Mage Armor, Shield, Adamantine, ×½ defense;
   - 5 resistance mixes.

   For every one, the attack total, hit, crit, damage and resulting health match. Of the 5,000, 3,299 hit and 217 were crits.
5. The order rules fire in is checked: `attack.mode`, `attack.stands`, `attack.resolve`, `attack.damage`, `damage.apply`. The `effect.listen.*` rules also run on the same events, find no triggers and emit nothing.
6. 5,000 seeded round-end ticks give the same results as `tickEffectInstances`. Each tick has one to three creatures, each with random attributes, save statuses and resistances. The effects are drawn from eight:
   - periodic damage, with and without saves;
   - healing;
   - an aura's effect;
   - ends when hurt;
   - saved against when hurt;
   - a permanent curse saved against at round end.

   About half the creatures are concentrating. For every tick, health, the effects left, their rounds left, and who lost concentration all match. Across the 5,000 ticks there were 15,682 saves, 9,886 effects ended, 1,236 creatures went down, and 2,079 lost concentration.

   Concentration is checked against a copy of `resolveRound.ts:382-390, 1481`, because that check is a closure inside `resolveMovement` and isn't exported.

7. An effect's damage takes temporary health first. This is a deliberate change from `tickEffectInstances` (Loren, 2026-12-20).
