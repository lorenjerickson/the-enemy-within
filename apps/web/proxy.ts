import { auth0 } from "./lib/auth0";

/** Auth0's routes (/auth/login, /auth/callback, /auth/logout) and rolling sessions, on every request (Next.js 16's proxy). */
export async function proxy(request: Request) {
  return await auth0.middleware(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|health).*)"],
};
