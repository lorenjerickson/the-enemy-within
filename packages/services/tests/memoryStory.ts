import type { CharacterId, Discovery, DiscoveryId, JournalEntry, Objective, ObjectiveId, StoryId } from "@tew/domain";
import type { JournalRepository } from "../src/journal.ts";
import type { Link, StoryRepository } from "../src/story.ts";

/** A story in memory, for the service's tests (it keeps the contract like any other repository). */
export function memoryStory(): StoryRepository {
  const discoveries = new Map<number, Discovery>(), objectives = new Map<number, Objective>(), links = new Map<string, Link["relation"]>();
  let next = 1;
  const byTitle = <T extends { title: string }>(xs: T[]) => [...xs].sort((a, b) => a.title.localeCompare(b.title));
  const key = (a: number, b: number) => `${Math.min(a, b)}:${Math.max(a, b)}`;
  return {
    discoveries: () => byTitle([...discoveries.values()]).map((d) => ({ ...d })),
    discovery: (_s, id) => { const d = discoveries.get(id); return d && { ...d }; },
    saveDiscovery(_s, id, d) { const at = (id ?? next++) as DiscoveryId; discoveries.set(at, { ...d, id: at, storyId: 1 as StoryId }); return at; },
    setFound: (_s, id, found) => { const d = discoveries.get(id); if (d) d.found = found; },
    deleteDiscovery(_s, id) {
      discoveries.delete(id);
      for (const k of [...links.keys()]) if (k.split(":").map(Number).includes(id)) links.delete(k);
      for (const o of objectives.values()) if (o.rewardDiscoveryId === id) o.rewardDiscoveryId = null;
    },
    links: (_s, id) => [...links].flatMap(([k, relation]) => {
      const [a, b] = k.split(":").map(Number);
      return a === id ? [{ otherId: b as DiscoveryId, relation }] : b === id ? [{ otherId: a as DiscoveryId, relation }] : [];
    }),
    setLinks(_s, id, ls) {
      for (const k of [...links.keys()]) if (k.split(":").map(Number).includes(id)) links.delete(k);
      for (const l of ls) if (l.otherId !== id) links.set(key(id, l.otherId), l.relation);
    },
    objectives: () => byTitle([...objectives.values()]).map((o) => ({ ...o, characterIds: [...o.characterIds] })),
    objective: (_s, id) => { const o = objectives.get(id); return o && { ...o, characterIds: [...o.characterIds] }; },
    saveObjective(_s, id, o) {
      const at = (id ?? next++) as ObjectiveId;
      objectives.set(at, { ...o, characterIds: [...o.characterIds], id: at, storyId: 1 as StoryId, status: objectives.get(at)?.status ?? "open" });
      return at;
    },
    setObjectiveStatus: (_s, id, status) => { const o = objectives.get(id); if (o) o.status = status; },
    setObjectiveRevealed: (_s, id, revealed) => { const o = objectives.get(id); if (o) o.revealed = revealed; },
    deleteObjective(_s, id) {
      objectives.delete(id);
      for (const d of discoveries.values()) if (d.objectiveId === id) d.objectiveId = null;
    },
  };
}

/** Journals in memory. */
export function memoryJournal(): JournalRepository {
  const entries: JournalEntry[] = [];
  return {
    add(scope, characterId, about, e) {
      const discoveryId = "discoveryId" in about ? about.discoveryId : null, objectiveId = "objectiveId" in about ? about.objectiveId : null;
      if (entries.some((x) => x.characterId === characterId && (discoveryId ? x.discoveryId === discoveryId : x.objectiveId === objectiveId))) return false;
      entries.push({ id: entries.length + 1, campaignId: scope.campaignId, characterId, discoveryId, objectiveId, notes: "", ...e });
      return true;
    },
    journal: (_s, c) => entries.filter((e) => e.characterId === c).sort((a, b) => b.created - a.created || b.id - a.id).map((e) => ({ ...e })),
    entry: (_s, id) => { const e = entries.find((x) => x.id === id); return e && { ...e }; },
    saveNotes: (_s, id, notes) => { const e = entries.find((x) => x.id === id); if (e) e.notes = notes; },
    revealedTo: (_s, d) => entries.filter((e) => e.discoveryId === d).map((e) => e.characterId as CharacterId),
  };
}
