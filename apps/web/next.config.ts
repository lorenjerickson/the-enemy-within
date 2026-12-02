import path from "node:path";
import * as nextEnv from "@next/env";
import type { NextConfig } from "next";

// The repo's .env files (.env.local and the rest) live at the monorepo's root, shared by every app; Next would only
// look in apps/web. Values already in the environment (the server's, in production) win, as Next's own loading does.
// @next/env is CommonJS: Next's config loader sees its exports directly, plain Node ESM under `default`.
const { loadEnvConfig } = (nextEnv as typeof nextEnv & { default?: typeof nextEnv }).default ?? nextEnv;
loadEnvConfig(path.join(__dirname, "../.."), process.env.NODE_ENV !== "production");

const nextConfig: NextConfig = {
  output: "standalone", // a self-contained server for the Docker image (see Dockerfile)
  outputFileTracingRoot: path.join(__dirname, "../.."), // the monorepo's root: its node_modules go into the standalone output
  serverExternalPackages: ["better-sqlite3"],
  transpilePackages: ["@tew/domain", "@tew/engine", "@tew/services"], // the workspace's packages are TypeScript source
  experimental: { agentUpgrade: "security", serverActions: { bodySizeLimit: "10mb" } },
  // The catalogue of creatures is the Bestiary (Loren, 2026-12-02): old links still land.
  redirects: async () => [{ source: "/campaign/creatures/:rest*", destination: "/campaign/bestiary/:rest*", permanent: true }],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
