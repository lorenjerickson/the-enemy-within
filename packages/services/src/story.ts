import type { CharacterId, Discovery, DiscoveryId, JournalEntry, Objective, ObjectiveId, ObjectiveStatus } from "@tew/domain";
import type { CalendarService } from "./calendar.ts";
import type { About, JournalRepository } from "./journal.ts";
import type { CampaignScope } from "./scope.ts";

/** A discovery as written by the GM (the repository gives it its id and story). */
export type DiscoveryFields = Omit<Discovery, "id" | "storyId">;
/** An objective as written by the GM, with whom it's for (its status changes on its own: setObjectiveStatus). */
export type ObjectiveFields = Omit<Objective, "id" | "storyId" | "status">;
/** How a discovery relates to another (stored once per pair, seen from both). */
export type Link = { otherId: DiscoveryId; relation: "contradicts" | "reinforces" };

/**
 * A campaign's story, as stored: discoveries (what the party can learn) and objectives (what it's asked to do), all
 * written by the GM. Today each campaign has one story; Phase 5 stores several. What follows from them (who learns what,
 * what a settled objective sets off) is the story service's (C3).
 * Contract: contracts/story.ts.
 */
export interface StoryRepository {
  /** By title. */
  discoveries(scope: CampaignScope): Discovery[];
  discovery(scope: CampaignScope, id: DiscoveryId): Discovery | undefined;
  /** Adds (id null) or replaces a discovery; returns its id. */
  saveDiscovery(scope: CampaignScope, id: DiscoveryId | null, d: DiscoveryFields): DiscoveryId;
  /** Marks it found (or not). */
  setFound(scope: CampaignScope, id: DiscoveryId, found: boolean): void;
  /** Removes it, its links, and any objective's reward pointing at it. */
  deleteDiscovery(scope: CampaignScope, id: DiscoveryId): void;
  links(scope: CampaignScope, id: DiscoveryId): Link[];
  /** Replaces a discovery's links (a link to itself is ignored). */
  setLinks(scope: CampaignScope, id: DiscoveryId, links: Link[]): void;

  /** By title. */
  objectives(scope: CampaignScope): Objective[];
  objective(scope: CampaignScope, id: ObjectiveId): Objective | undefined;
  /** Adds (id null, status open) or replaces an objective and whom it's for; returns its id. */
  saveObjective(scope: CampaignScope, id: ObjectiveId | null, o: ObjectiveFields): ObjectiveId;
  setObjectiveStatus(scope: CampaignScope, id: ObjectiveId, status: ObjectiveStatus): void;
  setObjectiveRevealed(scope: CampaignScope, id: ObjectiveId, revealed: boolean): void;
  /** Removes it, and any discovery's pointer to it. */
  deleteObjective(scope: CampaignScope, id: ObjectiveId): void;
}


/**
 * Something the GM attached that the caller must run (the service never runs scripts: docs, "who does what"), with how
 * to word its outcome in the GM's notes.
 */
export type ScriptToRun = { script: string; ran: string; failed: string };
/** What settling an objective sets off, in order: notes for the GM, and scripts the GM attached for the caller to run. */
export type Step = { note: string } | ScriptToRun;

/**
 * The campaign's story: what the GM writes (discoveries, objectives, links) and what follows when play reveals or
 * settles them. Every consequence is one the GM authored: the objective a discovery grants, an objective's reward
 * discovery, its reward and penalty scripts.
 */
export interface StoryService {
  discoveries(scope: CampaignScope): Discovery[];
  discovery(scope: CampaignScope, id: DiscoveryId): Discovery | undefined;
  saveDiscovery(scope: CampaignScope, id: DiscoveryId | null, d: DiscoveryFields): DiscoveryId;
  deleteDiscovery(scope: CampaignScope, id: DiscoveryId): void;
  links(scope: CampaignScope, id: DiscoveryId): Link[];
  setLinks(scope: CampaignScope, id: DiscoveryId, links: Link[]): void;
  objectives(scope: CampaignScope): Objective[];
  objective(scope: CampaignScope, id: ObjectiveId): Objective | undefined;
  saveObjective(scope: CampaignScope, id: ObjectiveId | null, o: ObjectiveFields): ObjectiveId;
  deleteObjective(scope: CampaignScope, id: ObjectiveId): void;
  setObjectiveRevealed(scope: CampaignScope, id: ObjectiveId, revealed: boolean): void;

  journal(scope: CampaignScope, characterId: CharacterId): JournalEntry[];
  journalEntry(scope: CampaignScope, id: number): JournalEntry | undefined;
  saveNotes(scope: CampaignScope, id: number, notes: string): void;
  /** The characters a discovery has been revealed to. */
  revealedTo(scope: CampaignScope, discoveryId: DiscoveryId): CharacterId[];
  /** Who an objective is for: its characters, or the whole party when it names none. */
  recipients(scope: CampaignScope, objectiveId: ObjectiveId): CharacterId[];
  /** Writes each known objective into the journals of everyone it's for who doesn't have it yet. */
  syncObjectiveJournals(scope: CampaignScope): void;

  /**
   * A discovery is revealed to some of the party (by default all of it): its title and text go into their journals.
   * The first time it's found, it's marked found and an objective it grants becomes known; its "when found" script, if
   * it has one, comes back for the caller to run.
   */
  reveal(scope: CampaignScope, id: DiscoveryId, characterIds?: CharacterId[]): ScriptToRun | null;
  /**
   * An objective is settled (by the GM, or by a script): its status is recorded; on success its reward discovery is
   * revealed to those it's for; then its reward or penalty script. The steps come back in order for the caller.
   */
  settle(scope: CampaignScope, id: ObjectiveId, status: ObjectiveStatus): Step[];
}

export function storyService(
  story: StoryRepository, journal: JournalRepository, calendar: CalendarService, party: (scope: CampaignScope) => CharacterId[],
): StoryService {
  const recipients = (scope: CampaignScope, id: ObjectiveId) => {
    const o = story.objective(scope, id);
    return o?.characterIds.length ? o.characterIds : party(scope);
  };
  const write = (scope: CampaignScope, c: CharacterId, about: About, title: string, text: string) =>
    journal.add(scope, c, about, { title, text, created: calendar.now(scope) });
  const syncObjectiveJournals = (scope: CampaignScope) => {
    for (const o of story.objectives(scope)) if (o.revealed) for (const c of recipients(scope, o.id)) write(scope, c, { objectiveId: o.id }, o.title, o.description);
  };
  const reveal = (scope: CampaignScope, id: DiscoveryId, characterIds?: CharacterId[]): ScriptToRun | null => {
    const d = story.discovery(scope, id);
    if (!d) return null;
    for (const c of characterIds ?? party(scope)) write(scope, c, { discoveryId: id }, d.title, d.text);
    if (d.found) return null;
    story.setFound(scope, id, true);
    if (d.objectiveId !== null) story.setObjectiveRevealed(scope, d.objectiveId, true);
    syncObjectiveJournals(scope); // the objective it grants, now known
    return d.onFound.trim() ? { script: d.onFound, ran: 'Its "when found" script ran: ', failed: 'Its "when found" script failed: ' } : null;
  };
  return {
    discoveries: (scope) => story.discoveries(scope),
    discovery: (scope, id) => story.discovery(scope, id),
    saveDiscovery: (scope, id, d) => story.saveDiscovery(scope, id, d),
    deleteDiscovery: (scope, id) => story.deleteDiscovery(scope, id),
    links: (scope, id) => story.links(scope, id),
    setLinks: (scope, id, links) => story.setLinks(scope, id, links),
    objectives: (scope) => story.objectives(scope),
    objective: (scope, id) => story.objective(scope, id),
    saveObjective: (scope, id, o) => story.saveObjective(scope, id, o),
    deleteObjective: (scope, id) => story.deleteObjective(scope, id),
    setObjectiveRevealed: (scope, id, revealed) => story.setObjectiveRevealed(scope, id, revealed),
    journal: (scope, c) => journal.journal(scope, c),
    journalEntry: (scope, id) => journal.entry(scope, id),
    saveNotes: (scope, id, notes) => journal.saveNotes(scope, id, notes),
    revealedTo: (scope, d) => journal.revealedTo(scope, d),
    recipients,
    syncObjectiveJournals,
    reveal,
    settle(scope, id, status) {
      const o = story.objective(scope, id);
      if (!o) return [];
      story.setObjectiveStatus(scope, id, status);
      const steps: Step[] = [];
      if (status === "succeeded" && o.rewardDiscoveryId !== null) {
        const whenFound = reveal(scope, o.rewardDiscoveryId, recipients(scope, id));
        steps.push({ note: "The reward discovery was revealed to those it was for." });
        if (whenFound) steps.push(whenFound);
      }
      const script = status === "succeeded" ? o.rewardScript : status === "failed" ? o.penaltyScript : "";
      if (script.trim()) steps.push({ script, ran: `${status === "succeeded" ? "Reward" : "Penalty"} script ran: `, failed: "Script error: " });
      return steps;
    },
  };
}
