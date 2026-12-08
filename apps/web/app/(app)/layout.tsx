import { has } from "@tew/services/access";
import Link from "next/link";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { playAs } from "./sessions/actions";
import JoinPrompt from "./lobby/JoinPrompt";
import Logo from "@/app/Logo";
import { logout, requireUser } from "@/lib/auth";
import { currentScope, services } from "@/lib/services";

async function doLogout() {
  "use server";
  await logout();
  redirect("/login");
}

export default async function AppLayout({ children }: { children: ReactNode }) {
  await connection();
  if (!services.users.isSetUp()) redirect("/setup");
  const user = await requireUser();
  // A session open that this player hasn't joined (they're asked to).
  const session = has(user, "player") ? services.gameSessions.open(currentScope()) : undefined;
  const open = session && !user.playedBy && !services.gameSessions.isRemoved(currentScope(), session.id, user.id) && !services.gameSessions.present(currentScope(), session.id).includes(user.id) ? session : undefined;

  return (
    <>
      <header className="navbar bg-base-200 px-4">
        <Link href="/" className="mr-6"><Logo variant="wide" width={98} className="h-10 w-auto" priority /></Link>
        {user.playedBy && (
          <form action={playAs.bind(null, null)} className="ml-auto flex items-center gap-2 text-sm" data-acting-as>
            <span className="badge badge-info">Playing as {user.name}</span>
            <button className="btn btn-xs">Back to GM</button>
          </form>
        )}
        <details className={`dropdown dropdown-end ${user.playedBy ? "" : "ml-auto"}`}>
          <summary className="btn btn-ghost btn-sm">{user.name}</summary>
          <ul className="menu dropdown-content bg-base-100 rounded-box z-10 w-40 p-2 shadow">
            <li>
              <form action={doLogout}>
                <button className="w-full text-left">Log out</button>
              </form>
            </li>
          </ul>
        </details>
      </header>
      <main className="p-8 in-data-focus:p-4">{children}</main>
      {has(user, "player") && <JoinPrompt initial={open ? { id: open.id, number: open.number, began: !!open.beganAt } : null} />}
    </>
  );
}
