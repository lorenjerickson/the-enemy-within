import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Req } from "@nestjs/common";
import {
  ChangeObjective, CreateObjective, IF_MATCH, OBJECTIVE_DEFAULTS,
  type Deadline, type Objective, type ObjectiveFields, type ScopeRef,
} from "@wanderlust/contracts";
import type { ArtifactId, ArtifactKind } from "@wanderlust/domain";
import type { RunEvent } from "@wanderlust/engine/run";
import {
  invalid, newId, notFound, ServiceError,
  type AuthoringScope, type FoldedArtifact, type ReadScope, type RunScope,
} from "@wanderlust/services";
import { RunsGateway } from "./runs.gateway.ts";
import { RUN_QUEUE, type RunQueue } from "./runs.queue.ts";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { DRAFTS, REPOS, type Drafts, type Repos } from "./deps.ts";

/**
 * F5b's calls: objectives in a world's or a campaign's draft, and a run's own (the GM's, made by the run's events)
 * (packages/contracts/src/f5b.ts, docs/spec/f5-tasks.md F5b). Fields hold its words, whether it's the party's, its
 * deadline and whether any or all of its discoveries complete it; the GM's notes are the GM-only facet; whom it's
 * for, what completes it, its condition and its reward's and penalty's discoveries and scripts are links. Like a
 * discovery, it's changed only where it was made (decision 1).
 */

const origin = (f: { origin: string }) => (f.origin === "world" ? "world" : f.origin === "campaign" ? "campaign" : "run") as Objective["origin"];
const ifMatch = (req: unknown): number => {
  const raw = ((req as { headers: Record<string, string | undefined> }).headers[IF_MATCH] ?? "").replace(/"/g, "").trim();
  if (!/^\d+$/.test(raw)) throw invalid("Name the revision you changed in If-Match.");
  return Number(raw);
};
const ref = (s: ReadScope): ScopeRef => ({ worldId: s.worldId, campaignId: s.level === "world" ? null : s.campaignId, ...(s.level === "run" ? { runId: s.runId } : {}) });

/** Each link's kind, the artifact kind it points at, and how a missing one is called. */
const LINKS = {
  for: ["character", "character"], "completed-by": ["discovery", "discovery"], condition: ["script", "script"],
  reward: ["discovery", "discovery"], "reward-script": ["script", "script"], penalty: ["discovery", "discovery"], "penalty-script": ["script", "script"],
} as const satisfies Record<string, readonly [ArtifactKind, string]>;
type LinkKind = keyof typeof LINKS;

export function objectiveFieldsOf(f: FoldedArtifact<"objective">): ObjectiveFields {
  const raw = f.fields as Record<string, unknown>;
  const all = (k: LinkKind) => f.links.filter((l) => l.kind === k).map((l) => l.to as string);
  const one = (k: LinkKind) => all(k)[0] ?? null;
  return {
    name: f.fields.name,
    text: (raw.text as string | undefined) ?? "",
    gmText: (f.gmFields?.text as string | undefined) ?? "",
    party: raw.party !== false,
    characters: all("for"),
    deadline: (raw.deadline as Deadline | null | undefined) ?? null,
    completedBy: all("completed-by"),
    completes: raw.completes === "all" ? "all" : "any",
    condition: one("condition"),
    reward: { text: (raw.rewardText as string | undefined) ?? "", discovery: one("reward"), script: one("reward-script") },
    penalty: { text: (raw.penaltyText as string | undefined) ?? "", discovery: one("penalty"), script: one("penalty-script") },
  };
}
const stored = (f: ObjectiveFields) => ({
  name: f.name.trim(), text: f.text, party: f.party, completes: f.completes, deadline: f.deadline, rewardText: f.reward.text, penaltyText: f.penalty.text,
});
function linksOf(f: ObjectiveFields) {
  const out: { kind: LinkKind; to: ArtifactId }[] = [];
  const put = (kind: LinkKind, ids: (string | null)[]) => ids.forEach((id) => id && out.push({ kind, to: id as ArtifactId }));
  put("for", f.party ? [] : f.characters);
  put("completed-by", f.completedBy);
  put("condition", [f.condition]);
  put("reward", [f.reward.discovery]);
  put("reward-script", [f.reward.script]);
  put("penalty", [f.penalty.discovery]);
  put("penalty-script", [f.penalty.script]);
  return out;
}

/** What the routes of each scope share: reading, naming what it links to, and the checks. */
class Objectives {
  constructor(protected readonly repos: Repos) {}

  protected all = (s: ReadScope) => this.repos.authoring.list(s, "objective");
  protected async view(s: ReadScope, f: FoldedArtifact<"objective">): Promise<Objective> {
    const fields = objectiveFieldsOf(f);
    const names: Record<string, string> = {};
    for (const l of f.links) {
      const kind = LINKS[l.kind as LinkKind]?.[0];
      if (!kind || names[l.to]) continue;
      const t = await this.repos.authoring.get(s, kind, l.to);
      names[l.to] = t ? String((t.fields as { name?: unknown }).name ?? "") : "Gone";
    }
    return { id: f.id, fields: { ...fields, characters: fields.party ? [] : fields.characters }, revision: f.base, origin: origin(f), names };
  }
  protected async listView(s: ReadScope) {
    return Promise.all((await this.all(s)).map((f) => this.view(s, f)));
  }
  /** Throws `invalid` if the name's taken here, it's for nobody, or what it links to isn't here. */
  protected async check(s: ReadScope, f: ObjectiveFields, id: string | null) {
    const same = (await this.all(s)).find((o) => o.id !== id && o.fields.name.trim().toLowerCase() === f.name.trim().toLowerCase());
    if (same) throw invalid(`There's already an objective called ${same.fields.name}.`);
    if (!f.party && s.level === "world") throw invalid("A world has no characters: a world's objective is the whole party's.");
    if (!f.party && !f.characters.length) throw invalid("Choose whom it's for: the whole party, or at least one character.");
    for (const l of linksOf(f)) {
      const [kind, word] = LINKS[l.kind];
      if (!(await this.repos.authoring.get(s, kind, l.to))) throw invalid(`There's no such ${word} here.`);
    }
    if (new Set(f.completedBy).size !== f.completedBy.length) throw invalid("A discovery completes it once: it's listed twice.");
    if (new Set(f.characters).size !== f.characters.length) throw invalid("A character is listed twice.");
  }
}

/** Objectives in a world's or a campaign's draft: made, changed and removed through authoring. */
class AuthoredObjectives extends Objectives {
  constructor(repos: Repos, protected readonly drafts: Drafts) {
    super(repos);
  }
  protected scope = (req: unknown) => signed(req).scope as AuthoringScope;
  protected announce(s: AuthoringScope, id: string, revision: number, removed = false) {
    this.drafts.changed({ ref: { scope: ref(s), kind: "objective", id, revision }, removed });
  }
  protected async worded<T>(name: string, write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (e) {
      if (e instanceof ServiceError && e.reason === "name-taken") throw invalid(`There's already an objective called ${name.trim()} in this world.`);
      if (e instanceof ServiceError && e.reason === "not-overlaid") throw invalid("That objective is the world's: a campaign can't change it, but it can write its own.");
      throw e;
    }
  }

  @Get("objectives")
  list(@Req() req: unknown) {
    return this.listView(this.scope(req));
  }

  @Get("objectives/:id")
  async get(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const f = await this.repos.authoring.get(s, "objective", id as ArtifactId);
    if (!f) throw notFound();
    return this.view(s, f);
  }

  @Post("objectives")
  @Needs({ changes: true })
  async create(@Req() req: unknown, @Body() body: unknown) {
    const s = this.scope(req);
    const f = { ...OBJECTIVE_DEFAULTS, ...CreateObjective.parse(body).fields } as ObjectiveFields;
    await this.check(s, f, null);
    const made = await this.worded(f.name, () => this.repos.authoring.create(s, {
      kind: "objective", fields: stored(f) as never, gmFields: { text: f.gmText }, links: linksOf(f),
    }));
    this.announce(s, made.id, made.base);
    return this.view(s, made);
  }

  @Patch("objectives/:id")
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const s = this.scope(req);
    const changes = ChangeObjective.parse(body).fields;
    const current = await this.repos.authoring.get(s, "objective", id as ArtifactId);
    if (!current) throw notFound();
    const f = { ...objectiveFieldsOf(current), ...changes };
    await this.check(s, f, id);
    const revised = await this.worded(f.name, () => this.repos.authoring.revise(s, "objective", id as ArtifactId, ifMatch(req), {
      fields: stored(f) as never,
      ...(changes.gmText !== undefined ? { gmFields: { text: f.gmText } } : {}),
      links: linksOf(f),
    }));
    this.announce(s, revised.id, revised.base);
    return this.view(s, revised);
  }

  @Delete("objectives/:id")
  @HttpCode(204)
  @Needs({ changes: true })
  async remove(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const base = ifMatch(req);
    const current = await this.repos.authoring.get(s, "objective", id as ArtifactId);
    if (!current) throw notFound();
    if (current.origin !== s.level) throw invalid(`That objective is the ${current.origin}'s: remove it there.`);
    await this.repos.authoring.remove(s, "objective", id as ArtifactId, base);
    this.announce(s, id, base + 1, true);
  }
}

@Controller("worlds/:w")
export class WorldObjectivesController extends AuthoredObjectives {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

@Controller("worlds/:w/campaigns/:c")
export class CampaignObjectivesController extends AuthoredObjectives {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

/** A run's objectives, for its GM: the world's and the campaign's as the run's version has them, and the run's own (events). */
@Controller("worlds/:w/campaigns/:c/runs/:r")
export class RunObjectivesController extends Objectives {
  constructor(
    @Inject(REPOS) repos: Repos,
    @Inject(RUN_QUEUE) private readonly queue: RunQueue,
    @Inject(RunsGateway) private readonly gateway: RunsGateway,
  ) {
    super(repos);
  }
  private scope = (req: unknown) => signed(req).scope as RunScope;
  private async record(s: RunScope, event: RunEvent) {
    const appended = await this.queue.run(s.runId, s.userId, event.type, () =>
      this.repos.runs.append(s, { idempotencyKey: newId(), decide: (st) => (st.status === "ended" ? { ok: false, reason: "run-ended", message: "This run has ended." } : { ok: true, events: [event] }) }));
    await this.gateway.published(s, appended);
  }
  private async own(s: RunScope, id: string) {
    const f = await this.repos.authoring.get(s, "objective", id as ArtifactId);
    if (!f) throw notFound();
    if (f.origin !== "run") throw invalid(`That objective is the ${f.origin}'s: a run can't change it, but it can write its own.`);
    return f;
  }

  @Get("objectives")
  list(@Req() req: unknown) {
    return this.listView(this.scope(req));
  }

  @Get("objectives/:id")
  async get(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const f = await this.repos.authoring.get(s, "objective", id as ArtifactId);
    if (!f) throw notFound();
    return this.view(s, f);
  }

  @Post("objectives")
  @Needs({ changes: true })
  async create(@Req() req: unknown, @Body() body: unknown) {
    const s = this.scope(req);
    const f = { ...OBJECTIVE_DEFAULTS, ...CreateObjective.parse(body).fields } as ObjectiveFields;
    await this.check(s, f, null);
    const id = newId();
    await this.record(s, { type: "RunObjectiveWritten", id, made: true, fields: stored(f), gmFields: { text: f.gmText }, links: linksOf(f) });
    return this.view(s, (await this.repos.authoring.get(s, "objective", id as ArtifactId))!);
  }

  @Patch("objectives/:id")
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const s = this.scope(req);
    const changes = ChangeObjective.parse(body).fields;
    const current = await this.own(s, id);
    if (ifMatch(req) !== current.base) throw invalid("Someone changed this objective since you opened it: look again.");
    const f = { ...objectiveFieldsOf(current), ...changes };
    await this.check(s, f, id);
    await this.record(s, { type: "RunObjectiveWritten", id, made: false, fields: stored(f), gmFields: { text: f.gmText }, links: linksOf(f) });
    return this.view(s, (await this.repos.authoring.get(s, "objective", id as ArtifactId))!);
  }

  @Delete("objectives/:id")
  @HttpCode(204)
  @Needs({ changes: true })
  async remove(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const current = await this.own(s, id);
    await this.record(s, { type: "RunObjectiveRemoved", id, name: current.fields.name });
  }
}

export const F5B_CONTROLLERS = [WorldObjectivesController, CampaignObjectivesController, RunObjectivesController];
