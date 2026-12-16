import "@fontsource-variable/montserrat/wght.css"; // Montserrat, self-hosted (U1)
import "./globals.css";
import { ConfirmProvider } from "../components/Confirm";
import { WatchInvites } from "../components/WatchInvites";
import { auth0 } from "../lib/auth0";
import { liveUrl } from "../lib/scope";

export const metadata = { title: "Wanderlust" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const signedIn = !!(await auth0.getSession());
  return (
    <html lang="en" data-theme="ember-brass">
      <body>
        <ConfirmProvider>
          {signedIn && <WatchInvites liveUrl={liveUrl()} />}
          {children}
        </ConfirmProvider>
      </body>
    </html>
  );
}
