import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone", // a self-contained server for the Docker image (see Dockerfile)
  outputFileTracingRoot: path.join(__dirname, "../.."), // the monorepo's root: its node_modules go into the standalone output
  serverExternalPackages: ["better-sqlite3"],
  transpilePackages: ["@tew/domain", "@tew/engine", "@tew/services"], // the workspace's packages are TypeScript source
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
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
