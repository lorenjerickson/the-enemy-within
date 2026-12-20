import type { ReactNode } from "react";
import { api } from "../../lib/api";
import { auth0 } from "../../lib/auth0";
import { liveUrl } from "../../lib/scope";
import { MobileMenu, ShellAppBar, ShellProvider, ShellStatusBar } from "../../components/Shell";
import { JoinPrompt } from "../../components/JoinPrompt";
import { SystemProvider } from "../../components/System";

/**
 * The shell (U2; Figma's Shared shell reference): the app bar, the page's levels between, the status bar. Drawn only
 * for someone signed in; what it offers follows their roles (Q1, Q2), left out rather than hidden.
 */
export default async function ShellLayout({ children }: { children: ReactNode }) {
  const session = await auth0.getSession();
  const client = session ? await api() : null;
  const [me, system] = client ? await Promise.all([client.me(), client.system()]) : [null, null];
  if (!me?.ok) return <>{children}</>;
  if (!system?.ok) throw new Error(system?.error.message ?? "The game system couldn't be read.");
  const { name, email, roles } = me.value;
  return (
    <SystemProvider system={system.value}>
    <ShellProvider liveUrl={liveUrl()}>
      <div className="flex h-dvh flex-col">
        <ShellAppBar name={name ?? email} email={email} roles={roles} />
        <div className="flex min-h-0 flex-1">{children}</div>
        <ShellStatusBar />
      </div>
      <MobileMenu roles={roles} />
      {/* F6P1: the old app's join prompt, for players. */}
      {roles.includes("player") && <JoinPrompt />}
    </ShellProvider>
    </SystemProvider>
  );
}
