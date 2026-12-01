import type { Action, ActionId, Effect, EffectId, CreatureKind, CreatureKindId, Item, ItemId, Profession, ProfessionId, Rank, RankId, RankModifier } from "@tew/domain";
import type { ActionRepository, EffectRepository, CreatureKindRepository, ItemRepository, ProfessionRepository, RankGrantRepository } from "../src/catalog.ts";

/** A catalogue in memory, for the service's tests (it keeps the contracts like any other repository). */
export function memoryItems(): ItemRepository {
  const items = new Map<number, Item>();
  let next = 1;
  const copy = (i: Item): Item => ({ ...i, slots: [...i.slots] });
  return {
    items: () => [...items.values()].sort((a, b) => a.name.localeCompare(b.name)).map(copy),
    item: (_s, id) => { const i = items.get(id); return i && copy(i); },
    saveItem(_s, id, item) { const at = (id ?? next++) as ItemId; items.set(at, copy({ ...item, id: at })); return at; },
  };
}

/** Creature kinds in memory. */
export function memoryCreatureKinds(): CreatureKindRepository {
  const kinds = new Map<number, CreatureKind>();
  let next = 1;
  const copy = (k: CreatureKind): CreatureKind => structuredClone(k);
  return {
    creatureKinds: () => [...kinds.values()].sort((a, b) => a.name.localeCompare(b.name)).map(copy),
    creatureKind: (_s, id) => { const k = kinds.get(id); return k && copy(k); },
    saveCreatureKind(_s, id, kind) { const at = (id ?? next++) as CreatureKindId; kinds.set(at, copy({ ...kind, id: at })); return at; },
  };
}

/** Professions, ranks and advancements in memory. */
export function memoryProfessions(): ProfessionRepository {
  const professions = new Map<number, Profession>(), ranks = new Map<number, Rank>(), links = new Set<string>();
  let next = 1;
  const byName = <T extends { name: string }>(xs: T[]) => [...xs].sort((a, b) => a.name.localeCompare(b.name)).map((x) => ({ ...x }));
  const pairs = () => [...links].map((k) => k.split(":").map(Number) as [number, number]);
  const later = (id: number) => {
    const out: number[] = [], todo = [id];
    while (todo.length) { const at = todo.pop()!; for (const [f, t] of pairs()) if (f === at && t !== id && !out.includes(t)) { out.push(t); todo.push(t); } }
    return out;
  };
  const self: ProfessionRepository = {
    professions: () => byName([...professions.values()]),
    profession: (_s, id) => { const p = professions.get(id); return p && { ...p }; },
    saveProfession(_s, id, p) { const at = (id ?? next++) as ProfessionId; professions.set(at, { ...p, id: at }); return at; },
    deleteProfession(_s, id) { if ([...ranks.values()].some((r) => r.professionId === id)) throw new Error("Remove its ranks first"); professions.delete(id); },
    ranks: (_s, pid) => byName([...ranks.values()].filter((r) => pid === undefined || r.professionId === pid)),
    rank: (_s, id) => { const r = ranks.get(id); return r && { ...r }; },
    saveRank(_s, id, r) {
      if (id !== null) { const was = ranks.get(id); if (was) ranks.set(id, { ...was, name: r.name, description: r.description }); return id; }
      const at = next++ as RankId; ranks.set(at, { ...r, id: at }); return at;
    },
    nextRanks: (_s, id) => byName(pairs().filter(([f]) => f === id).map(([, t]) => ranks.get(t)!).filter(Boolean)),
    previousRanks: (_s, id) => byName(pairs().filter(([, t]) => t === id).map(([f]) => ranks.get(f)!).filter(Boolean)),
    link: (_s, from, to) => { if (from !== to) links.add(`${from}:${to}`); },
    unlink: (_s, from, to) => void links.delete(`${from}:${to}`),
    moveRank(s, id, after, pid) {
      const moving = [id, ...later(id)];
      if (after !== null && moving.includes(after)) throw new Error("A rank can't come after itself or a rank it leads to");
      for (const [f, t] of pairs()) if (t === id) links.delete(`${f}:${t}`);
      if (ranks.get(id)?.professionId !== pid) {
        for (const [f, t] of pairs()) if (moving.includes(t) && !moving.includes(f)) links.delete(`${f}:${t}`);
        for (const m of moving) { const r = ranks.get(m); if (r) r.professionId = pid; }
      }
      if (after !== null) self.link(s, after, id);
    },
    deleteRank(s, id) {
      const before = pairs().find(([, t]) => t === id)?.[0] ?? null, after = pairs().filter(([f]) => f === id).map(([, t]) => t);
      for (const [f, t] of pairs()) if (f === id || t === id) links.delete(`${f}:${t}`);
      if (before !== null) for (const a of after) self.link(s, before as RankId, a as RankId);
      ranks.delete(id);
    },
  };
  return self;
}

/** What ranks grant, in memory (its starting items are looked up in `items`). */
export function memoryRankGrants(items: ItemRepository): RankGrantRepository {
  const modifiers: RankModifier[] = [], granted = new Set<string>();
  let next = 1;
  return {
    modifiers: (_s, rankId) => modifiers.filter((m) => m.rankId === rankId).map((m) => ({ ...m })),
    addModifier(_s, rankId, m) { const id = next++; modifiers.push({ id, rankId, ...m }); return id; },
    removeModifier: (_s, id) => { const i = modifiers.findIndex((m) => m.id === id); if (i >= 0) modifiers.splice(i, 1); },
    startingItems: (s, rankId) => items.items(s).filter((i) => granted.has(`${rankId}:${i.id}`)),
    grantItem: (_s, rankId, itemId) => void granted.add(`${rankId}:${itemId}`),
    revokeItem: (_s, rankId, itemId) => void granted.delete(`${rankId}:${itemId}`),
  };
}

/** Actions in memory. */
export function memoryActions(): ActionRepository {
  const actions = new Map<number, Action>();
  let next = 1;
  return {
    actions: (_s, by) => [...actions.values()].filter((a) => a.grantedBy.kind === by.kind && a.grantedBy.id === by.id)
      .sort((a, b) => a.name.localeCompare(b.name)).map((a) => structuredClone(a)),
    saveAction(_s, id, by, a) {
      const at = (id ?? next++) as ActionId;
      actions.set(at, structuredClone({ ...a, id: at, grantedBy: actions.get(at)?.grantedBy ?? by }));
      return at;
    },
    removeAction: (_s, id) => void actions.delete(id),
  };
}

/** The effect catalogue in memory. */
export function memoryEffects(): EffectRepository {
  const effects = new Map<number, Effect>();
  let next = 1;
  return {
    effects: () => [...effects.values()].sort((a, b) => a.name.localeCompare(b.name)).map((e) => structuredClone(e)),
    effect: (_s, id) => { const e = effects.get(id); return e && structuredClone(e); },
    saveEffect(_s, id, e) { const at = (id ?? next++) as EffectId; effects.set(at, structuredClone({ ...e, id: at })); return at; },
    removeEffect: (_s, id) => void effects.delete(id),
  };
}
