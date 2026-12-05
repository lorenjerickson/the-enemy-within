import { NextResponse, type NextRequest } from "next/server";

/**
 * Opening a world, campaign or run from the dashboard (P5b-1): marks it "last visited" (a cookie, read only by the
 * dashboard) and goes to its pages. Until the areas move to /world/…/campaign/…/run/… (P5b-2, 3), those are today's.
 */
const PAGES: Record<string, string> = { campaign: "/campaign/story", run: "/sessions", play: "/lobby" }; // a world: /world/:id

export async function GET(req: NextRequest, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  const to = kind === "world" ? `/world/${id}` : PAGES[kind];
  if (!to || !/^\d+$/.test(id)) return NextResponse.redirect(new URL("/", req.url));
  const res = NextResponse.redirect(new URL(to, req.url));
  res.cookies.set("last_visited", `${kind === "play" ? "run" : kind}:${id}`, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return res;
}
