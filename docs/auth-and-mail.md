# Sign-in and mail: setting up Auth0 and Resend

The new app signs people in with Auth0's passwordless email codes and sends its own mail through Resend; Auth0 sends
its codes through Resend too, so all mail comes from one domain (G0b M1, M2; G0e API-6; G2). This is the one-time setup
for a development tenant. Production's tenant is set up the same way in G7.

Settings go in `.env.local` at the repository root (git-ignored); `.env.example` lists them with where each comes
from. After any change, run:

```
pnpm auth:check
```

It confirms each setting is filled in and accepted, without printing a value or sending anything.

## 1. Resend

1. Make an account at resend.com and add your sending domain (Domains › Add domain). Add the DNS records it shows at
   your registrar, and wait until the domain shows **Verified**.
2. API Keys › Create API key (sending access is enough). Put it in `RESEND_API_KEY`.
3. `MAIL_FROM` is the sender, e.g. `Wanderlust <invitations@your-domain>`; the domain must be the verified one.

## 2. Auth0

1. **Tenant:** a free tenant for development. Its domain (e.g. `dev-abc123.us.auth0.com`, no `https://`) goes in
   `AUTH0_DOMAIN`.
2. **Application:** Applications › Create Application › **Regular Web Application**. Its Client ID and Client Secret go
   in `AUTH0_CLIENT_ID` and `AUTH0_CLIENT_SECRET`. In its settings:
   - Allowed Callback URLs: `http://localhost:3100/auth/callback`
   - Allowed Logout URLs and Allowed Web Origins: `http://localhost:3100`
3. **API:** Applications › APIs › Create API. Name it (e.g. Wanderlust API); its **Identifier** is the audience, a
   URL-shaped name that's never called (it can't be changed later). It goes in `AUTH0_AUDIENCE`. In its settings,
   turn on **Allow Offline Access** (staying signed in). If the API has an **Application Access** tab, allow the web
   app for user access.
4. **Passwordless email:** Authentication › Passwordless › **Email**: turn it on, with a one-time code (not a magic
   link). On its Applications tab, enable the web app. Then, on the web app's **Connections** tab, turn off
   Username-Password-Authentication and any social connections, so the code is the only way in.
5. **Login page:** Authentication › Authentication Profile › **Identifier First**, so the hosted page asks for the
   email and sends the code.
6. **The email in the token (optional):** without it, the API asks Auth0's userinfo for the verified email on a first sign-in. Actions › Library › Create Action › Build from scratch, trigger **Login / Post Login**,
   named e.g. "Email in access token", with this code; Deploy it, then add it to the Login flow (Actions › Triggers ›
   post-login, drag it in, Apply):

   ```js
   exports.onExecutePostLogin = async (event, api) => {
     if (event.user.email && event.user.email_verified) {
       api.accessToken.setCustomClaim("https://wanderlust-vtt.com/email", event.user.email);
     }
   };
   ```

   The API finds the account by this email. Auth0 lets anyone receive a code; the API refuses an email with no account
   (invite-only, J7), so invitations don't create Auth0 users.
7. **Auth0's mail through Resend:** Branding › Email Provider › **Use my own email provider** › SMTP:
   host `smtp.resend.com`, port `465`, username `resend`, password your Resend API key, and the From address as in
   `MAIL_FROM`. Send a test email from that page.

## 3. The rest of `.env.local`

- `AUTH0_SECRET`: any long random string for the new app's session cookie: `openssl rand -hex 32`.
- `APP_BASE_URL`: `http://localhost:3100`; `API_URL`: `http://localhost:3001`.
- `FIRST_ADMIN_EMAIL`: on an empty database, the first sign-in with this email makes the account, with admin and gm.
  Once an admin exists it does nothing (API-6a).
