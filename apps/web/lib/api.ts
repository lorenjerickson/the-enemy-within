import "server-only";
import { redirect } from "next/navigation";
import { wanderlustClient, type Result } from "@wanderlust/client";
import { auth0 } from "./auth0";

/**
 * The typed client on the server, with the signed-in person's access token (the token never reaches the browser).
 * Anyone not signed in goes to Auth0's login; an email with no account to the refusal page (after Auth0 has checked
 * the code, so the email is proven).
 */
export async function api() {
  const session = await auth0.getSession();
  if (!session) redirect("/auth/login");
  return wanderlustClient({
    baseUrl: process.env.API_URL ?? "http://localhost:3001",
    token: async () => (await auth0.getAccessToken()).token,
  });
}

/** The value, or the right page for a failure that means "not signed in" or "no account". */
export async function must<T>(r: Result<T>): Promise<T> {
  if (r.ok) return r.value;
  if (r.error.error === "unauthenticated") redirect("/auth/login");
  if (r.error.error === "refused" && r.error.reason === "no-account") redirect("/refused");
  throw new Error(r.error.message);
}
