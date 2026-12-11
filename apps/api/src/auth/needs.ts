import { SetMetadata } from "@nestjs/common";
import type { AccountRole } from "@wanderlust/domain";
import type { Acting } from "@wanderlust/services";

/**
 * What a route needs, read by the guard (G2; docs/spec/g2-api.md):
 * - `public`: no sign-in (a health check);
 * - `roles`: the account must hold one of these;
 * - `as`: the role a `/worlds/:w…` address is proved for (gm unless said); `viewer` for a run's GM or its admitted
 *   spectators (G4);
 * - `changes`: the route authors or administers, so it is refused while acting as a character (API-8, P5b-9).
 */
export type Need = { public?: true; roles?: AccountRole[]; as?: Acting | "viewer"; changes?: true };
export const NEED = "wanderlust:need";
export const Needs = (need: Need) => SetMetadata(NEED, need);
