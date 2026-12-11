import "./globals.css";
import { ConfirmProvider } from "../components/Confirm";

export const metadata = { title: "Wanderlust" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><ConfirmProvider>{children}</ConfirmProvider></body>
    </html>
  );
}
