import type { CharacterId, DiscoveryId, ObjectiveId } from "@tew/domain";
import { journalContract } from "../src/contracts/journal.ts";
import { storyContract } from "../src/contracts/story.ts";
import { SINGLE } from "../src/scope.ts";
import { memoryJournal, memoryStory } from "./memoryStory.ts";

let n = 1000;
storyContract("memory story", memoryStory, SINGLE, () => [++n as CharacterId, ++n as CharacterId]);
journalContract("memory journal", memoryJournal, SINGLE, () => ({ characters: [++n as CharacterId, ++n as CharacterId], discovery: ++n as DiscoveryId, objective: ++n as ObjectiveId }));
