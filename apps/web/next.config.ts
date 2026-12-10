import path from "node:path";
import type { NextConfig } from "next";

// The new frontend (G0e API-24, Loren 2026-12-10): it reaches the API only through @wanderlust/client, never a database.
const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname, "../.."),
  transpilePackages: ["@wanderlust/client"], // the workspace's packages are TypeScript source
};

export default nextConfig;
