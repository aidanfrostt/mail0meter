import fs from "fs";
import path from "path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

/** Walk up until we find `apps/web/package.json` (repo root = parent of `apps`). */
function findRepoRootWithAppsWeb(start: string): string | undefined {
  let dir = path.resolve(start);
  for (let i = 0; i < 12; i++) {
    const marker = path.join(dir, "apps", "web", "package.json");
    if (fs.existsSync(marker)) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return undefined;
}

const repoRoot =
  findRepoRootWithAppsWeb(process.cwd()) ??
  findRepoRootWithAppsWeb(__dirname) ??
  path.resolve(__dirname, "..", "..");

const isDev = process.env.NODE_ENV !== "production";
loadEnvConfig(repoRoot, isDev);
loadEnvConfig(path.resolve(__dirname), isDev);

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname,
  },
  serverExternalPackages: ["better-sqlite3", "googleapis"],
};

export default nextConfig;
