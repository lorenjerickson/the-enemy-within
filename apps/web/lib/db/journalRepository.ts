import type { CharacterId, DiscoveryId, JournalEntry, ObjectiveId } from "@tew/domain";
import type { JournalRepository } from "@tew/services/journal";
import { assertSingle, type CampaignScope } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { discoveryRecipients, getJournalEntry, listJournal, saveJournalNotes, type JournalEntry as Row } from "@/lib/story";

/** Journals in SQLite: today's one campaign (any other scope is refused until Phase 5). */
const toEntry = (scope: CampaignScope, r: Row): JournalEntry => ({
  id: r.id, campaignId: scope.campaignId, characterId: r.character_id as CharacterId, discoveryId: r.discovery_id as DiscoveryId | null,
  objectiveId: r.objective_id as ObjectiveId | null, title: r.title, text: r.text, notes: r.notes, created: r.created,
});

export const sqliteJournal: JournalRepository = {
  add(scope, characterId, about, e) {
    assertSingle(scope);
    const [column, id] = "discoveryId" in about ? ["discovery_id", about.discoveryId] : ["objective_id", about.objectiveId];
    if (db.prepare<[number, number], { id: number }>(`SELECT id FROM journal_entries WHERE character_id = ? AND ${column} = ?`).get(characterId, id)) return false;
    db.prepare<[number, number, string, string, number]>(`INSERT INTO journal_entries (character_id, ${column}, title, text, created) VALUES (?, ?, ?, ?, ?)`)
      .run(characterId, id, e.title, e.text, e.created);
    return true;
  },
  journal(scope, characterId) { assertSingle(scope); return listJournal(characterId).map((r) => toEntry(scope, r)); },
  entry(scope, id) { assertSingle(scope); const r = getJournalEntry(id); return r && toEntry(scope, r); },
  saveNotes(scope, id, notes) { assertSingle(scope); saveJournalNotes(id, notes); },
  revealedTo(scope, discoveryId) { assertSingle(scope); return discoveryRecipients(discoveryId) as CharacterId[]; },
};
