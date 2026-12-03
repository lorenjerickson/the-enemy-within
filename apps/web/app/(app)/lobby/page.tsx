import { has } from "@tew/services/access";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { listPlayerCharacters } from "@/lib/characters";
import AutoRefresh from "../AutoRefresh";
import PlayerPresence from "../sessions/PlayerPresence";
import { checkIn } from "./actions";
import Logo from "@/app/Logo";
import { currentScope, services } from "@/lib/services";

/** A player waiting for the session to begin: they're present while this page is open. */
export default async function Lobby() {
  await connection();
  const user = await requireUser();
  if (has(user, "gm")) redirect("/sessions");
  const session = services.gameSessions.open(currentScope());
  // Joining without a character: make one first.
  if (session && !listPlayerCharacters(user.id).length) redirect("/character/new");
  if (session?.beganAt && !services.gameSessions.isRemoved(currentScope(), session.id, user.id)) redirect("/play"); // the session is played full screen
  if (session && !user.playedBy) services.gameSessions.markPresent(currentScope(), session.id, user.id);
  return (
    <div className="max-w-xl space-y-4">
      <AutoRefresh checkIn={checkIn} />
      <Logo variant="wide" width={576} className="w-full h-auto" priority />
      {!session ? (
        <p className="opacity-70">There&apos;s no session right now.</p>
      ) : (
        <>
          <h2 className="text-xl font-semibold">Session {session.number}</h2>
          {services.gameSessions.isRemoved(currentScope(), session.id, user.id) ? <p className="opacity-80" data-left-out>The GM has left you out of this session.</p> : <p className="opacity-80">Waiting for everyone to join. The GM will begin the session.</p>}
          <PlayerPresence sessionId={session.id} />
        </>
      )}
    </div>
  );
}

