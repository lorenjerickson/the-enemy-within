import type { CharacterId, DiscoveryId, JournalEntry, ObjectiveId } from "@wanderlust/domain";
import type { RunScope } from "./scope.ts";

/** What a journal entry is about: a discovery revealed, or an objective made known. */
export type About = { discoveryId: DiscoveryId } | { objectiveId: ObjectiveId };

/**
 * Characters' journals in a campaign, as stored: discoveries revealed to them and objectives made known to them (the
 * title and text as written when they learned it, kept even if the GM later changes or deletes the original), with
 * the player's own notes. Contract: contracts/journal.ts.
 */
export interface JournalRepository {
  /** Writes it into the character's journal, once per discovery or objective; false if they already had it. */
  add(scope: RunScope, characterId: CharacterId, about: About, entry: { title: string; text: string; created: number }): boolean;
  /** A character's journal, newest first. */
  journal(scope: RunScope, characterId: CharacterId): JournalEntry[];
  entry(scope: RunScope, id: number): JournalEntry | undefined;
  saveNotes(scope: RunScope, id: number, notes: string): void;
  /** The characters a discovery has been revealed to. */
  revealedTo(scope: RunScope, discoveryId: DiscoveryId): CharacterId[];
}
