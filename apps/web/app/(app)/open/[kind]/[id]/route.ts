import { NextResponse, type NextRequest } from "next/server";

/**
 * Opening a world, campaign or run from the dashboard (P5b-1): marks it "last visited" (a cookie, read only by the
 * dashboard) and goes to its pages. Until the areas move to /world/…/campaign/…/run/… (P5b-2, 3), those are today's.
 */
const PAGES: Record<string, string> = { campaign: "/campaign/story" }; // a world: /world/:id; a run: its pages (the GM) or its lobby (a player)

export async function GET(req: NextRequest, { params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  const run = (id: string) => `/world/1/campaign/1/run/${id}`; // until runs are real (P5b-5): Run 1 is World 1 › Campaign 1's
  const to = kind === "world" ? `/world/${id}` : kind === "run" ? run(id) : kind === "play" ? `${run(id)}/lobby` : PAGES[kind];
  if (!to || !/^\d+$/.test(id)) return NextResponse.redirect(new URL("/", req.url));
  const res = NextResponse.redirect(new URL(to, req.url));
  res.cookies.set("last_visited", `${kind === "play" ? "run" : kind}:${id}`, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return res;
}
