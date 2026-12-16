import "@fontsource-variable/montserrat/wght.css"; // Montserrat, self-hosted (U1)
import "./globals.css";
import { ConfirmProvider } from "../components/Confirm";

export const metadata = { title: "Wanderlust" };

/** The whole app, in the ember-brass theme (U2). The shell is in (shell)/layout.tsx; /play and /design stand outside it. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="ember-brass">
      <body>
        <ConfirmProvider>{children}</ConfirmProvider>
      </body>
    </html>
  );
}
