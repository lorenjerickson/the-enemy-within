/** Fly's health check for the web app (G7-1): answers while the server is up, with no sign-in and no data. */
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ ok: true });
}
