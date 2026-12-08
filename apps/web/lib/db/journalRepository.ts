import type { CharacterId, DiscoveryId, JournalEntry, ObjectiveId } from "@tew/domain";
import type { JournalRepository } from "@tew/services/journal";
import type { RunScope } from "@tew/services/scope";
import { knownRun } from "@/lib/db/worldsRepository";
import "@/lib/db/runState"; // its run_id columns
import { db } from "@/lib/db/connection";
import { discoveryRecipients, getJournalEntry, listJournal, saveJournalNotes, type JournalEntry as Row } from "@/lib/story";

/**
 * Journals in SQLite (P5b-7d-2a): each entry names the run it was written in; a character's journal travels with it
 * (Loren, 2026-12-07), so it's read whole, from any run or the Tavern.
 */
const toEntry = (scope: RunScope, r: Row): JournalEntry => ({
  id: r.id, campaignId: scope.campaignId, characterId: r.character_id as CharacterId, discoveryId: r.discovery_id as DiscoveryId | null,
  objectiveId: r.objective_id as ObjectiveId | null, title: r.title, text: r.text, notes: r.notes, created: r.created,
});

export const sqliteJournal: JournalRepository = {
  add(scope, characterId, about, e) {
    knownRun(scope);
    const [column, id] = "discoveryId" in about ? ["discovery_id", about.discoveryId] : ["objective_id", about.objectiveId];
    if (db.prepare<[number, number], { id: number }>(`SELECT id FROM run_journal_entries WHERE character_id = ? AND ${column} = ?`).get(characterId, id)) return false;
    db.prepare<[number, number, number, string, string, number]>(`INSERT INTO run_journal_entries (run_id, character_id, ${column}, title, text, created) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(scope.runId, characterId, id, e.title, e.text, e.created);
    return true;
  },
  journal(scope, characterId) { knownRun(scope); return listJournal(characterId).map((r) => toEntry(scope, r)); },
  entry(scope, id) { knownRun(scope); const r = getJournalEntry(id); return r && toEntry(scope, r); },
  saveNotes(scope, id, notes) { knownRun(scope); saveJournalNotes(id, notes); },
  revealedTo(scope, discoveryId) { knownRun(scope); return discoveryRecipients(scope, discoveryId) as CharacterId[]; },
};
