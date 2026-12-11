import { auth0 } from "../../lib/auth0";

/** After Auth0 has checked the code, an email nobody invited lands here (J7; wording reviewed with the G2 list). */
export default async function Refused() {
  const email = (await auth0.getSession())?.user.email ?? "that email";
  return (
    <main className="narrow">
      <h1>Wanderlust</h1>
      <p>There&apos;s no account for {email}. Ask your GM for an invitation.</p>
      {/* A plain link: the logout route is Auth0's, not a page. Signing out sends you back to Auth0's login. */}
      <a className="button" href="/auth/logout">Try another email</a>
    </main>
  );
}
