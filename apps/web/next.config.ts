import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// The new frontend (G0e API-24, Loren 2026-12-10): it reaches the API only through @wanderlust/client, never a database.
// One settings file for the repository: .env.local at its root (Auth0, the API's address).
const rootEnv = path.join(__dirname, "../../.env.local");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const nextConfig: NextConfig = {
  output: "standalone", // a self-contained server for its Docker image (apps/web/Dockerfile, G7)
  outputFileTracingRoot: path.join(__dirname, "../.."),
  transpilePackages: ["@wanderlust/client", "@wanderlust/contracts", "@wanderlust/engine", "@wanderlust/domain", "@wanderlust/ui", "@wanderlust/vfx"], // the workspace's packages are TypeScript source
  // Tailwind 4 through its Turbopack loader (U1), as Next's CSS guide and the old app do.
  turbopack: { rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } } },
};

export default nextConfig;
