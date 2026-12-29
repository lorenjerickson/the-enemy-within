import { Catch, HttpException, type ArgumentsHost, type ExceptionFilter } from "@nestjs/common";
import { ServiceError } from "@wanderlust/services";
import { ZodError } from "zod";

/** What a refusal carries for the screen beyond its message (G6: what still uses an asset). */
const details = (e: ServiceError) => (e as { details?: unknown }).details;

const STATUS = { refused: 422, forbidden: 403, "not-found": 404, conflict: 409, invalid: 400 } as const;

/** Every failure as one of API-3's error bodies (G0e API-3); a missing or bad token is a bare 401. */
@Catch()
export class ErrorsFilter implements ExceptionFilter {
  catch(e: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<{ status(n: number): { json(b: unknown): void } }>();
    if (e instanceof ServiceError) {
      // Being turned away at sign-in is about access, not a rule of play: 403.
      const status = e.kind === "refused" && e.reason === "no-account" ? 403 : STATUS[e.kind];
      return res.status(status).json(e.kind === "refused" ? { error: "refused", reason: e.reason, message: e.message }
        : e.kind === "invalid" ? { error: "invalid", message: e.message, issues: [] }
        : { error: e.kind, message: e.message, ...(details(e) ? { details: details(e) } : {}) });
    }
    if (e instanceof ZodError) {
      // A rule of ours says what's wrong in words; a value of the wrong shape doesn't.
      const said = e.issues.find((i) => i.code === "custom" && i.message)?.message;
      return res.status(400).json({ error: "invalid", message: said ?? "That doesn't match what this call takes.",
        issues: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) });
    }
    if (e instanceof HttpException) {
      const status = e.getStatus();
      if (status === 401) return res.status(401).json({ error: "unauthenticated", message: "Sign in again." });
      if (status === 404) return res.status(404).json({ error: "not-found", message: "Not found." });
      return res.status(status).json({ error: status === 403 ? "forbidden" : "invalid", message: e.message, ...(status === 403 ? {} : { issues: [] }) });
    }
    console.error(e);
    return res.status(500).json({ error: "server", message: "Something went wrong on the server." });
  }
}
