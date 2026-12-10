import { baseOf, type Where } from "@/lib/where";
import type { SessionId } from "@tew/domain";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { currentScope, services } from "@/lib/services";
import { triggerText } from "@/lib/game";
import { scriptNames } from "@/lib/scriptNames";
import { CalendarPanel } from "@/app/(app)/sessions/CalendarPanel";
import { ScriptConsole } from "@/app/(app)/sessions/ScriptConsole";
import { TriggersPanel } from "@/app/(app)/sessions/TriggersPanel";
import { beginSession, endSession } from "@/app/(app)/sessions/actions";
import AutoRefresh from "@/app/(app)/AutoRefresh";
import PlayerPresence from "@/app/(app)/sessions/PlayerPresence";
import SessionSummary from "@/app/(app)/sessions/SessionSummary";

/** One session. The calendar is here until it moves to the GM's control surface. */
export default async function Session({ params }: { params: Promise<{ id: string } & Where> }) {
  const base = baseOf(await params);
  await connection();
  await requireGm();
  const session = services.gameSessions.session(currentScope(), Number((await params).id) as SessionId);
  if (!session) notFound();
  // The lobby: everyone gathers before the GM begins.
  const lobby = !session.beganAt && !session.endedAt;
  // A running session is played full screen.
  if (session.beganAt && !session.endedAt) redirect(`${base}/play`);
  return (
    <div className="flex flex-col gap-4">
      {lobby && <AutoRefresh />}
      <div className="flex items-baseline gap-3">
        <Link href={`${base}/sessions`} className="link link-hover text-sm opacity-70">
          Sessions
        </Link>
        <span className="opacity-40">/</span>
        <h2 className="text-xl font-semibold">Session {session.number}</h2>
        <span className="text-sm opacity-60">
          {new Date(session.startedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
        </span>
        {lobby && <span className="badge badge-info badge-sm">lobby</span>}
        {session.endedAt ? (
          <span className="badge badge-ghost badge-sm">ended</span>
        ) : lobby ? (
          <form action={beginSession.bind(null, session.id)} className="ml-auto">
            <button className="btn btn-primary btn-sm">Begin session</button>
          </form>
        ) : (
          <form action={endSession.bind(null, session.id)} className="ml-auto">
            <button className="btn btn-sm">End session</button>
          </form>
        )}
      </div>
      {session.endedAt && (
        <div className="rounded-box bg-base-200 p-4 max-w-3xl space-y-2">
          <h3 className="font-semibold">Summary</h3>
          <SessionSummary summary={session.summary} />
        </div>
      )}
      {lobby && (
        <div className="max-w-xl space-y-2">
          <p className="opacity-80">Waiting for the players to join. They join from their home page. Mark anyone who can't make it as GM plays: in the game, click their character's token to play as them.</p>
          <PlayerPresence sessionId={session.id} manage />
        </div>
      )}
      {!lobby && (
        <>
          <CalendarPanel now={services.calendar.now(currentScope())} timers={services.calendar.timers(currentScope())} />
          <TriggersPanel triggers={services.scriptState.triggers(currentScope()).map((t) => ({ id: t.id, text: triggerText(t), fired: t.fired, error: t.error }))} />
          <ScriptConsole names={scriptNames()} />
        </>
      )}
    </div>
  );
}

