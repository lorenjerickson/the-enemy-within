import { LiveController } from "./live.ts";
import { V1_CONTROLLERS } from "./v1.systems.ts";
import "reflect-metadata";
import { Controller, Get, Module, type Type } from "@nestjs/common";
import { APP_FILTER, APP_GUARD, NestFactory } from "@nestjs/core";
import { AuthGuard } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import type { Verify } from "./auth/tokens.ts";
import { DRAFTS, MAILER, OBJECTS, PICTURES, REPOS, SECOND, SETTINGS, VALUES, VERIFY, noDrafts, noValues, type Drafts, type MakePicture, type Repos, type Settings, type Values } from "./deps.ts";
import { G3_CONTROLLERS } from "./authoring.routes.ts";
import { Outbox, type Mailer } from "./mail/mailer.ts";
import { G2_CONTROLLERS } from "./routes.ts";
import { ErrorsFilter } from "./errors.filter.ts";
import { DraftsGateway } from "./drafts.gateway.ts";
import { CqrsModule } from "@nestjs/cqrs";
import { G4_CONTROLLERS, IssueRunCommandHandler } from "./runs.routes.ts";
import { RunsGateway } from "./runs.gateway.ts";
import { G6_CONTROLLERS } from "./media.routes.ts";
import { F1_CONTROLLERS } from "./f1.routes.ts";
import { F2A_CONTROLLERS } from "./f2a.routes.ts";
import { F2B_CONTROLLERS } from "./f2b.routes.ts";
import { F2D_CONTROLLERS } from "./f2d.creatures.ts";
import { F2E_CONTROLLERS } from "./f2e.professions.ts";
import { F4A_CONTROLLERS } from "./f4a.maps.ts";
import { F4B_CONTROLLERS } from "./f4b.structures.ts";
import { F4C_CONTROLLERS } from "./f4c.parts.ts";
import { F5A_CONTROLLERS } from "./f5a.discoveries.ts";
import { F5B_CONTROLLERS } from "./f5b.objectives.ts";
import { F5E_CONTROLLERS } from "./f5e.reveals.ts";
import { U3_CONTROLLERS } from "./u3.counts.ts";
import { WORLD_HOLDS_CONTROLLERS } from "./world-holds.ts";
import { W1_CONTROLLERS } from "./w1.world-home.ts";
import { F2F_CONTROLLERS } from "./f2f.scripts.ts";
import { F3A_CONTROLLERS } from "./f3a.characters.ts";
import { F3C_CONTROLLERS } from "./f3c.players.ts";
import { SystemController } from "./system.ts";
import { ActionClock } from "./runs.clock.ts";
import { SightController } from "./f6b.sight.ts";
import type { ObjectStore } from "@wanderlust/services";
import { QUEUE_DEFAULTS, RUN_QUEUE, RunQueue, type QueueSettings } from "./runs.queue.ts";
import { PRESENCE, Presence } from "./presence.ts";

@Controller("health")
@Needs({ public: true })
class HealthController {
  @Get()
  health() {
    return { ok: true };
  }
}

export type ApiDeps = { repos: Repos; verify: Verify; settings: Settings; mailer?: Mailer; drafts?: Drafts; queue?: Partial<QueueSettings>; objects?: ObjectStore | null; pictures?: MakePicture | null; presence?: Presence; values?: Values; second?: number | null };

/** The API from its parts: main.ts gives it PostgreSQL and Auth0; tests give it in-memory stores and their own keys. */
export async function createApi(deps: ApiDeps, controllers: Type[] = []) {
  @Module({
    imports: [CqrsModule.forRoot()],
    controllers: [HealthController, ...G2_CONTROLLERS, ...G3_CONTROLLERS, ...G4_CONTROLLERS, ...G6_CONTROLLERS, ...F1_CONTROLLERS, ...F2A_CONTROLLERS, ...F2B_CONTROLLERS, ...F2D_CONTROLLERS, ...F2E_CONTROLLERS, ...F2F_CONTROLLERS, ...F3A_CONTROLLERS, ...F3C_CONTROLLERS, SystemController, SightController, LiveController, ...F4A_CONTROLLERS, ...F4B_CONTROLLERS, ...F4C_CONTROLLERS, ...F5A_CONTROLLERS, ...F5B_CONTROLLERS, ...F5E_CONTROLLERS, ...U3_CONTROLLERS, ...W1_CONTROLLERS, ...WORLD_HOLDS_CONTROLLERS, ...V1_CONTROLLERS, ...controllers],
    providers: [
      DraftsGateway,
      RunsGateway,
      IssueRunCommandHandler,
      { provide: RUN_QUEUE, useValue: new RunQueue({ ...QUEUE_DEFAULTS, ...deps.queue }) },
      { provide: REPOS, useValue: deps.repos },
      { provide: PRESENCE, useValue: deps.presence ?? new Presence() },
      { provide: VALUES, useValue: deps.values ?? noValues },
      { provide: SECOND, useValue: deps.second === undefined ? 1000 : deps.second },
      ActionClock,
      { provide: VERIFY, useValue: deps.verify },
      { provide: OBJECTS, useValue: deps.objects ?? null },
      { provide: PICTURES, useValue: deps.pictures ?? null },
      { provide: SETTINGS, useValue: deps.settings },
      {
        provide: DRAFTS,
        inject: [DraftsGateway],
        useFactory: (gateway: DraftsGateway): Drafts => ({
          changed: (c) => {
            gateway.changed(c);
            (deps.drafts ?? noDrafts).changed(c);
          },
        }),
      },
      { provide: MAILER, useValue: deps.mailer ?? new Outbox(true) },
      { provide: APP_GUARD, useClass: AuthGuard },
      { provide: APP_FILTER, useClass: ErrorsFilter },
    ],
  })
  class Api {}
  return NestFactory.create(Api, { logger: ["error", "warn"] });
}
