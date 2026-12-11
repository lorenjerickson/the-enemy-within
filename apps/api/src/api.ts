import "reflect-metadata";
import { Controller, Get, Module, type Type } from "@nestjs/common";
import { APP_FILTER, APP_GUARD, NestFactory } from "@nestjs/core";
import { AuthGuard } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import type { Verify } from "./auth/tokens.ts";
import { DRAFTS, MAILER, REPOS, SETTINGS, VERIFY, noDrafts, type Drafts, type Repos, type Settings } from "./deps.ts";
import { G3_CONTROLLERS } from "./authoring.routes.ts";
import { Outbox, type Mailer } from "./mail/mailer.ts";
import { G2_CONTROLLERS } from "./routes.ts";
import { ErrorsFilter } from "./errors.filter.ts";
import { DraftsGateway } from "./drafts.gateway.ts";

@Controller("health")
@Needs({ public: true })
class HealthController {
  @Get()
  health() {
    return { ok: true };
  }
}

export type ApiDeps = { repos: Repos; verify: Verify; settings: Settings; mailer?: Mailer; drafts?: Drafts };

/** The API from its parts: main.ts gives it PostgreSQL and Auth0; tests give it in-memory stores and their own keys. */
export async function createApi(deps: ApiDeps, controllers: Type[] = []) {
  @Module({
    controllers: [HealthController, ...G2_CONTROLLERS, ...G3_CONTROLLERS, ...controllers],
    providers: [
      DraftsGateway,
      { provide: REPOS, useValue: deps.repos },
      { provide: VERIFY, useValue: deps.verify },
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
