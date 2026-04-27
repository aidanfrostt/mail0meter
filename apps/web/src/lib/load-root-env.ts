/**
 * Dotenv loader for repo root and `apps/web`: mirrors Next’s env discovery so code paths
 * that skip `next.config.ts` (e.g. some Turbopack workers) still see `process.env`.
 */
import fs from "fs";
import path from "path";
import dotenv from "dotenv";

import { findRepoRootWithAppsWeb } from "@/lib/repo-root";

let loaded = false;

function envFileNames(mode: "development" | "production" | "test"): string[] {
  if (mode === "test") {
    return [".env.test.local", ".env.test", ".env"];
  }
  return [`.env.${mode}.local`, ".env.local", `.env.${mode}`, ".env"];
}

function loadDotenvFiles(baseDir: string, names: string[]) {
  for (const name of names) {
    const file = path.join(baseDir, name);
    if (fs.existsSync(file)) {
      dotenv.config({ path: file, override: true });
    }
  }
}

/** Ensures repo-root and `apps/web` dotenv files are on `process.env` (Turbopack workers may skip `next.config` loading). */
export function ensureRootEnvLoaded(): void {
  if (loaded) return;
  loaded = true;

  const mode: "development" | "production" | "test" =
    process.env.NODE_ENV === "test"
      ? "test"
      : process.env.NODE_ENV === "production"
        ? "production"
        : "development";

  const names = envFileNames(mode);
  const cwd = process.cwd();
  const repoRoot =
    findRepoRootWithAppsWeb(cwd) ?? findRepoRootWithAppsWeb(path.join(cwd, ".."));

  if (repoRoot) {
    const appDir = path.join(repoRoot, "apps", "web");
    loadDotenvFiles(repoRoot, names);
    loadDotenvFiles(appDir, names);
  } else {
    loadDotenvFiles(cwd, names);
  }
}

ensureRootEnvLoaded();
